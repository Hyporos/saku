const express = require("express");
const culvertSchema = require("../schemas/culvertSchema.js");
const actionLogSchema = require("../schemas/actionLogSchema.js");
const { lookupRankings } = require("../domain/culvert/utils.js");
const {
  canonicalName,
  isValidCharacterName,
  UNLINK_ACTION,
  memberSinceFrom,
  linkCharacter,
  renameCharacter,
  unlinkCharacter,
  findRestorable,
  restoreSnapshot,
} = require("../domain/culvert/roster.js");
const {
  ARCHIVE_WINDOW_DAYS,
  escapeRegex,
  isDiscordId,
  isIsoDate,
  isStoredDate,
  graphColorName,
  writeActionLog,
  getActorId,
  fail,
} = require("./shared.js");
const { clearScanCache } = require("./scanCache.js");

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
// Creating, editing, transferring and removing characters, plus the restorable archive.

const router = express.Router({ caseSensitive: true });

// The rankings' capitalisation of a name, or the name as given when Nexon has no answer.
async function rankedName(name) {
  try {
    const [top] = await lookupRankings(name);
    return String(top?.characterName ?? "").trim() || name;
  } catch {
    return name;
  }
}

router.post("/admin/characters", async (req, res) => {
  try {
    const userId = String(req.body?.userId ?? "").trim();
    const typedName = canonicalName(String(req.body?.name ?? "").trim());
    const memberSince = memberSinceFrom(String(req.body?.memberSince ?? "").trim());

    if (!isDiscordId(userId) || !isValidCharacterName(typedName)) {
      return res.status(400).json({ error: "Invalid character payload" });
    }
    if (!memberSince.date) return res.status(400).json({ error: "Invalid memberSince date" });

    const name = await rankedName(typedName);
    if (!(await linkCharacter({ discordId: userId, name, memberSince: memberSince.date }))) {
      return res.status(409).json({ error: "Character name already exists" });
    }
    clearScanCache();
    const username = String(req.body?.username ?? "").trim() || userId;
    await writeActionLog(req, {
      action: "Link Character",
      target: username,
      details: `Linked character ${name} to user ${username} | User: ${username} | Character: ${name}`,
      category: "create",
    });
    res.json({ success: true });
  } catch (error) {
    fail(res, error, "creating character");
  }
});

router.patch("/admin/characters/:userId/:name", async (req, res) => {
  try {
    if (!isDiscordId(req.params.userId)) return res.status(400).json({ error: "Invalid user id" });
    const nextName = canonicalName(String(req.body?.name ?? "").trim());
    const memberSince = String(req.body?.memberSince ?? "");
    const graphColor = typeof req.body?.graphColor === "string" ? req.body.graphColor : undefined;
    const currentName = String(req.params.name ?? "");

    if (!isValidCharacterName(nextName)) return res.status(400).json({ error: "Invalid character name" });
    if (memberSince && !isIsoDate(memberSince) && !isStoredDate(memberSince)) {
      return res.status(400).json({ error: "Invalid memberSince date" });
    }
    const storedMemberSince = memberSince ? memberSinceFrom(memberSince) : null;
    if (storedMemberSince && !storedMemberSince.date) {
      return res.status(400).json({ error: "Invalid memberSince date" });
    }
    if (graphColor !== undefined && !/^\d{1,3},\d{1,3},\d{1,3}$/.test(graphColor)) {
      return res.status(400).json({ error: "Invalid graph color" });
    }

    const finalName = nextName.toLowerCase() !== currentName.toLowerCase() ? await rankedName(nextName) : nextName;

    const safeNextName = escapeRegex(finalName);
    const safeCurrentName = escapeRegex(currentName);

    const existingOwner = await culvertSchema.findOne(
      { _id: req.params.userId, "characters.name": { $regex: `^${safeCurrentName}$`, $options: "i" } },
      { "characters.$": 1 }
    );
    const existingChar = existingOwner?.characters?.[0];
    if (!existingChar) return res.status(404).json({ error: "Character not found" });

    const duplicateDoc = await culvertSchema.findOne(
      {
        "characters.name": { $regex: `^${safeNextName}$`, $options: "i" },
      },
      { _id: 1, characters: 1 }
    );

    const isSameCharacterRename = !!duplicateDoc &&
      String(duplicateDoc._id) === String(req.params.userId) &&
      duplicateDoc.characters?.some((c) => c.name?.toLowerCase() === currentName.toLowerCase()) &&
      finalName.toLowerCase() === currentName.toLowerCase();

    if (duplicateDoc && !isSameCharacterRename) {
      return res.status(409).json({ error: "Character name already exists" });
    }

    const nextMemberSince = storedMemberSince?.date || existingChar.memberSince || "";
    const nextGraphColor = graphColor ?? existingChar.graphColor;

    await culvertSchema.findOneAndUpdate(
      { _id: req.params.userId, "characters.name": { $regex: `^${safeCurrentName}$`, $options: "i" } },
      { $set: { "characters.$.memberSince": nextMemberSince, "characters.$.graphColor": nextGraphColor } }
    );

    // The scan exceptions, groups and finalized weeks follow the name, as /character rename does.
    const nameChanged = existingChar.name !== finalName;
    if (nameChanged) {
      await renameCharacter(existingChar.name, finalName);
      clearScanCache();
    }
    const memberSinceChanged = existingChar.memberSince !== nextMemberSince;
    const graphColorChanged = existingChar.graphColor !== nextGraphColor;

    const detailsParts = [];
    if (nameChanged) detailsParts.push(`Renamed from ${existingChar.name} to ${finalName}`);
    if (memberSinceChanged) detailsParts.push(`Member Since updated from ${existingChar.memberSince || "-"} to ${nextMemberSince || "-"}`);
    if (graphColorChanged) {
      detailsParts.push(
        `Graph Color updated from ${graphColorName(existingChar.graphColor)} to ${graphColorName(nextGraphColor)}`
      );
    }
    const details = detailsParts.join(" | ") || "Character updated";

    await writeActionLog(req, {
      action: nameChanged ? "Rename Character" : "Edit Character",
      target: existingChar.name,
      details,
      category: nameChanged ? "rename" : "edit",
    });
    res.json({ success: true });
  } catch (error) {
    fail(res, error, "updating character");
  }
});

router.post("/admin/characters/transfer", async (req, res) => {
  try {
    const { fromUserId, characterName, toUserId, deleteSource } = req.body;
    const fromUsername = String(req.body?.fromUsername ?? fromUserId);
    const toUsername = String(req.body?.toUsername ?? toUserId);
    if (!isDiscordId(fromUserId) || !isDiscordId(toUserId) || !characterName) {
      return res.status(400).json({ error: "Invalid transfer payload" });
    }
    const safeCharacterName = escapeRegex(String(characterName ?? ""));

    // Find the character in the source user's document
    const sourceDoc = await culvertSchema.findOne(
      { _id: fromUserId, "characters.name": { $regex: `^${safeCharacterName}$`, $options: "i" } },
      { "characters.$": 1 }
    );
    if (!sourceDoc?.characters?.[0]) {
      return res.status(404).json({ error: "Character not found" });
    }
    const character = sourceDoc.characters[0].toObject();

    const duplicateAtDestination = await culvertSchema.findOne(
      { _id: toUserId, "characters.name": { $regex: `^${safeCharacterName}$`, $options: "i" } },
      { _id: 1 }
    );
    if (duplicateAtDestination) {
      return res.status(409).json({ error: "Destination already has this character" });
    }

    // Push the character into the destination user (upsert if they have no DB doc yet)
    await culvertSchema.findByIdAndUpdate(
      toUserId,
      { $addToSet: { characters: character } },
      { upsert: true }
    );

    // Remove the character from the source user
    await culvertSchema.findByIdAndUpdate(fromUserId, {
      $pull: { characters: { name: { $regex: `^${safeCharacterName}$`, $options: "i" } } },
    });

    if (deleteSource) {
      // Checkbox checked — delete the source user document regardless of remaining characters
      await culvertSchema.deleteOne({ _id: fromUserId });
    }

    const transferDetailsParts = [`Owner updated from ${fromUsername} to ${toUsername}`];
    if (deleteSource) transferDetailsParts.push("Source User updated from Active to Deleted");

    await writeActionLog(req, {
      action: "Transfer Character",
      target: String(characterName),
      details: transferDetailsParts.join(" | "),
      category: "transfer",
    });

    res.json({ success: true });
  } catch (error) {
    fail(res, error, "transferring character");
  }
});

// Every character the panel removes goes through the same unlink /character unlink uses, so each one
// leaves a snapshot behind and shows up under Archived, restorable. With deleteSource the member's
// other characters go with the user, and are unlinked the same way first.
async function unlinkFromPanel(req, { userId, names, deleteSource, username }) {
  const who = username || userId;
  const actorId = getActorId(req);
  const doc = await culvertSchema.findById(userId, { "characters.name": 1 }).lean();
  const linked = (doc?.characters ?? []).map((c) => String(c.name));
  const chosen = new Set(names.map((n) => n.toLowerCase()));

  for (const name of linked) {
    if (chosen.has(name.toLowerCase())) {
      await unlinkCharacter({ ownerId: userId, name, actorId, note: `Unlinked from user ${who}` });
    } else if (deleteSource) {
      await unlinkCharacter({ ownerId: userId, name, actorId, note: `Removed with user ${who}` });
    }
  }

  if (deleteSource) {
    await culvertSchema.deleteOne({ _id: userId });
    await writeActionLog(req, { action: "Delete User", target: who, category: "delete" });
  }
  clearScanCache();
}

router.delete("/admin/characters/batch", async (req, res) => {
  try {
    const userId = String(req.body?.userId ?? "").trim();
    const names = Array.isArray(req.body?.names) ? req.body.names.map(String).filter(Boolean) : [];
    const deleteSource = req.body?.deleteSource === true;
    const username = String(req.body?.username ?? "").trim();

    if (!isDiscordId(userId) || names.length === 0) {
      return res.status(400).json({ error: "Invalid batch unlink payload" });
    }

    await unlinkFromPanel(req, { userId, names, deleteSource, username });
    res.json({ success: true });
  } catch (error) {
    fail(res, error, "batch unlinking characters");
  }
});

router.delete("/admin/characters/:userId/:name", async (req, res) => {
  try {
    if (!isDiscordId(req.params.userId)) return res.status(400).json({ error: "Invalid user id" });
    const deleteSource = String(req.query.deleteSource ?? "").toLowerCase() === "true";
    const username = String(req.query.username ?? "").trim();

    await unlinkFromPanel(req, { userId: req.params.userId, names: [String(req.params.name)], deleteSource, username });
    res.json({ success: true });
  } catch (error) {
    fail(res, error, "deleting character");
  }
});

// Scores — embedded in characters within culvertSchema

// Characters that /character unlink or the panel removed but that can still be put back. The unlink writes a full
// snapshot into the action log, and the log expires after 90 days, so this window is exactly how long
// a restore stays possible.
router.get("/admin/archived-characters", async (req, res) => {
  try {
    const entries = await actionLogSchema
      .find({ action: UNLINK_ACTION, snapshot: { $ne: null } })
      .sort({ timestamp: -1 })
      .limit(200)
      .lean();

    const live = new Set(
      (await culvertSchema.find({}, { "characters.name": 1 }).lean())
        .flatMap((doc) => (doc.characters ?? []).map((character) => character.name?.toLowerCase()))
        .filter(Boolean)
    );

    // Per name, the unlink a restore would put back (latestSnapshot in roster.js): the newest of its
    // last ten that has scores, else the newest. A name that is linked again is no longer archived.
    const byName = new Map();
    for (const entry of entries) {
      const key = entry.snapshot?.character?.name?.toLowerCase();
      if (!key || live.has(key)) continue;
      if (!byName.has(key)) byName.set(key, []);
      if (byName.get(key).length < 10) byName.get(key).push(entry);
    }

    const archived = [];
    for (const group of byName.values()) {
      const entry = group.find((e) => e.snapshot.character.scores?.length) ?? group[0];
      const character = entry.snapshot.character;

      const expiresAt = new Date(new Date(entry.timestamp).getTime() + ARCHIVE_WINDOW_DAYS * 86400000);
      archived.push({
        id: String(entry._id),
        name: character.name,
        ownerId: entry.snapshot.ownerId ?? null,
        memberSince: character.memberSince ?? null,
        scoreCount: character.scores?.length ?? 0,
        unlinkedAt: entry.timestamp,
        unlinkedBy: entry.actorId ?? null,
        expiresAt,
        daysLeft: Math.max(0, Math.ceil((expiresAt - Date.now()) / 86400000)),
      });
    }

    res.json(archived);
  } catch (error) {
    fail(res, error, "fetching archived characters");
  }
});

// The Archived view's Restore: exactly /character restore, through the same two calls, answered with
// the refusal in the command's words.
router.post("/admin/archived-characters/:name/restore", async (req, res) => {
  try {
    const name = canonicalName(String(req.params.name ?? "").trim());
    if (!isValidCharacterName(name)) return res.status(400).json({ error: "Invalid character name" });

    const found = await findRestorable(name);
    if (found.refusal === "missing") {
      return res.status(404).json({
        error: `No restorable record of ${name}. Unlinks are only kept for ${ARCHIVE_WINDOW_DAYS} days`,
      });
    }
    const restored = found.refusal ? found : await restoreSnapshot(found.entry, getActorId(req));
    if (restored.refusal) {
      return res.status(409).json({ error: `${restored.name} is already linked, so there is nothing to restore` });
    }

    clearScanCache();
    res.json({
      success: true,
      name: restored.name,
      ownerId: restored.ownerId,
      scoreCount: restored.scoreCount,
      exceptionCount: restored.exceptionCount,
    });
  } catch (error) {
    fail(res, error, "restoring character");
  }
});

module.exports = router;

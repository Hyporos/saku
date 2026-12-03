const express = require("express");
const culvertSchema = require("../schemas/culvertSchema.js");
const { nameMatch, validWeek, MAX_SCORE } = require("../domain/culvert/utils.js");
const {
  setWeekScore,
  replaceWeekScore,
  deleteWeekScore,
  updateScoreById,
  deleteScoreById,
  snapshotNote,
} = require("../domain/culvert/scores.js");
const { isIsoDate, writeActionLog, fail, objectId } = require("./shared.js");
const { clearScanCache } = require("./scanCache.js");

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
// Individual culvert scores, by character+date or by score id.

const router = express.Router({ caseSensitive: true });

// The same limits /culvert gpq and /character correct apply. A date that is not a past or current week's
// Wednesday is a key nothing else reads, so the score would sit invisible to graphs and finalize.
const validScore = (score) => Number.isFinite(score) && score >= 0 && score <= MAX_SCORE;

// The character's stored name and the score it already has for a week (undefined when none). Read
// before an edit or a delete so the action log can say what the value actually was, and so the write
// and the finalized week's copy use the name as stored. One $elemMatch, so "characters.$" is the named
// character: with two separate conditions it can be another character of the same member who has a
// score that week, and the write would then land on them.
async function existingScoreFor(character, safeDate) {
  const doc = await culvertSchema
    .findOne({ characters: { $elemMatch: { name: nameMatch(character), "scores.date": safeDate } } }, { "characters.$": 1 })
    .lean();
  const stored = doc?.characters?.[0];
  return { name: stored?.name, score: stored?.scores?.find((s) => s.date === safeDate) };
}

router.get("/admin/scores/:character", async (req, res) => {
  try {
    const user = await culvertSchema.findOne(
      { "characters.name": nameMatch(req.params.character) },
      { "characters.$": 1 }
    );
    res.json(user?.characters[0]?.scores ?? []);
  } catch (error) {
    fail(res, error, "fetching scores");
  }
});

router.post("/admin/scores", async (req, res) => {
  try {
    const character = String(req.body?.character ?? "").trim();
    const date = String(req.body?.date ?? "").trim();
    const score = Number(req.body?.score);
    if (!character || !validWeek(date).valid || !validScore(score)) {
      return res.status(400).json({ error: "Invalid score payload" });
    }
    const owner = await culvertSchema.findOne({ "characters.name": nameMatch(character) }, { "characters.$": 1 }).lean();
    const linked = owner?.characters?.[0];
    if (!linked) return res.status(404).json({ error: "Character not found" });

    const existing = linked.scores?.find((s) => s.date === date);
    const { snapshot } = await setWeekScore(linked.name, date, score, owner._id);
    clearScanCache(); // the scanner's report reads these scores
    await writeActionLog(req, {
      action: existing ? "Edit Score" : "Create Score",
      target: linked.name,
      details:
        (existing ? `Score updated from ${Number(existing.score)} to ${score} for ${date}` : `Date: ${date} | Score: ${score}`) +
        snapshotNote(snapshot),
      category: existing ? "edit" : "create",
    });
    res.json({ success: true });
  } catch (error) {
    fail(res, error, "adding score");
  }
});

router.patch("/admin/scores/:character/:date(\\d{4}-\\d{2}-\\d{2})", async (req, res) => {
  try {
    const character = String(req.params.character ?? "");
    const safeDate = String(req.params.date ?? "").trim();
    const score = Number(req.body?.score);
    if (!isIsoDate(safeDate) || !validScore(score)) {
      return res.status(400).json({ error: "Invalid score payload" });
    }
    const { name, score: existingScore } = await existingScoreFor(character, safeDate);
    const { snapshot } = name ? await replaceWeekScore(name, safeDate, score) : { snapshot: null };
    clearScanCache(); // the scanner's report reads these scores
    await writeActionLog(req, {
      action: "Edit Score",
      target: String(req.params.character),
      details: `Score updated from ${Number(existingScore?.score ?? 0)} to ${score}${snapshotNote(snapshot)}`,
      category: "edit",
    });
    res.json({ success: true });
  } catch (error) {
    fail(res, error, "updating score");
  }
});

router.delete("/admin/scores/:character/:date(\\d{4}-\\d{2}-\\d{2})", async (req, res) => {
  try {
    const character = String(req.params.character ?? "");
    const safeDate = String(req.params.date ?? "").trim();
    if (!isIsoDate(safeDate)) return res.status(400).json({ error: "Invalid score date" });

    const { name, score: existingScore } = await existingScoreFor(character, safeDate);
    const { snapshot } = name ? await deleteWeekScore(name, safeDate) : { snapshot: null };
    clearScanCache(); // the scanner's report reads these scores
    await writeActionLog(req, {
      action: "Delete Score",
      target: String(req.params.character),
      details: `Deleted score of ${Number(existingScore?.score ?? 0)} for date ${safeDate}${snapshotNote(snapshot)}`,
      category: "delete",
    });
    res.json({ success: true });
  } catch (error) {
    fail(res, error, "deleting score");
  }
});

// By-ID score routes — used for scores that have a Mongoose-generated _id.
// These are unambiguous and safer than using date as a key.

router.patch("/admin/scores/by-id/:scoreId", async (req, res) => {
  try {
    const scoreId = objectId(req.params.scoreId);
    if (!scoreId) return res.status(400).json({ error: "Invalid score id" });
    const scoreProvided = req.body?.score !== undefined;
    const dateProvided = req.body?.date !== undefined;
    if (!scoreProvided && !dateProvided) {
      return res.status(400).json({ error: "No score update fields provided" });
    }

    const score = Number(req.body?.score);
    const nextDate = String(req.body?.date ?? "").trim();
    if (scoreProvided && !validScore(score)) {
      return res.status(400).json({ error: "Invalid score" });
    }
    if (dateProvided && !validWeek(nextDate).valid) {
      return res.status(400).json({ error: "Invalid score date" });
    }

    const ownerDoc = await culvertSchema.findOne(
      { "characters.scores._id": scoreId },
      { characters: 1 }
    ).lean();
    if (!ownerDoc?.characters?.length) {
      return res.status(404).json({ error: "Score not found" });
    }

    let ownerCharacter = null;
    let existingScore = null;
    for (const character of ownerDoc.characters) {
      const matched = (character.scores ?? []).find((s) => String(s._id) === String(scoreId));
      if (matched) {
        ownerCharacter = character;
        existingScore = matched;
        break;
      }
    }

    if (!ownerCharacter || !existingScore) {
      return res.status(404).json({ error: "Score not found" });
    }

    if (dateProvided && nextDate !== existingScore.date) {
      const duplicateDate = (ownerCharacter.scores ?? []).some(
        (s) => s.date === nextDate && String(s._id) !== String(scoreId)
      );
      if (duplicateDate) {
        return res.status(409).json({ error: "A score for this date already exists" });
      }
    }

    const { snapshots } = await updateScoreById(
      scoreId,
      { name: ownerCharacter.name, date: existingScore.date, score: Number(existingScore.score) },
      { ...(scoreProvided ? { score } : {}), ...(dateProvided ? { date: nextDate } : {}) }
    );

    const detailsParts = [];
    if (scoreProvided && Number(existingScore.score) !== score) {
      detailsParts.push(`Score updated from ${Number(existingScore.score)} to ${score}`);
    }
    if (dateProvided && existingScore.date !== nextDate) {
      detailsParts.push(`Date updated from ${existingScore.date} to ${nextDate}`);
    }

    clearScanCache(); // the scanner's report reads these scores
    await writeActionLog(req, {
      action: "Edit Score",
      target: String(ownerCharacter.name),
      details: (detailsParts.length > 0 ? detailsParts.join(" | ") : "Score updated") + snapshotNote(...snapshots),
      category: "edit",
    });
    res.json({ success: true });
  } catch (error) {
    fail(res, error, "updating score by id");
  }
});

router.delete("/admin/scores/by-id/:scoreId", async (req, res) => {
  try {
    const scoreId = objectId(req.params.scoreId);
    if (!scoreId) return res.status(400).json({ error: "Invalid score id" });

    const ownerDoc = await culvertSchema.findOne(
      { "characters.scores._id": scoreId },
      { characters: 1 }
    ).lean();
    let ownerCharacterName = String(req.params.scoreId);
    let deletedScoreValue = 0;
    let deletedScoreDate = "";
    if (ownerDoc?.characters?.length) {
      for (const character of ownerDoc.characters) {
        const matchedScore = (character.scores ?? []).find((s) => String(s._id) === String(scoreId));
        if (matchedScore) {
          ownerCharacterName = String(character.name);
          deletedScoreValue = Number(matchedScore.score ?? 0);
          deletedScoreDate = String(matchedScore.date ?? "");
          break;
        }
      }
    }

    const found = ownerCharacterName !== String(req.params.scoreId);
    const { snapshot } = await deleteScoreById(scoreId, found ? { name: ownerCharacterName, date: deletedScoreDate } : undefined);
    clearScanCache(); // the scanner's report reads these scores
    await writeActionLog(req, {
      action: "Delete Score",
      target: ownerCharacterName,
      details: `Deleted score of ${deletedScoreValue} for date ${deletedScoreDate || "unknown"}${snapshotNote(snapshot)}`,
      category: "delete",
    });
    res.json({ success: true });
  } catch (error) {
    fail(res, error, "deleting score by id");
  }
});

// Exceptions — exceptionSchema documents

module.exports = router;

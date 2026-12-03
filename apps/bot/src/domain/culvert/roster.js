const dayjs = require("dayjs");
const culvertSchema = require("../../schemas/culvertSchema.js");
const exceptionSchema = require("../../schemas/exceptionSchema.js");
const weekSchema = require("../../schemas/weekSchema.js");
const actionLogSchema = require("../../schemas/actionLogSchema.js");
const { nameMatch } = require("./utils.js");
const { logAction } = require("../../lib/actionLog.js");

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
// Linking, renaming, unlinking and restoring characters, shared by /character and the webapp's character routes. The webapp
// once renamed only the character itself, so its scan exceptions, group and finalized weeks kept
// pointing at a name that no longer existed.

// MapleStory names are letters and digits in any script (Beár is real). Checked before anything reaches the database or the rankings API.
const VALID_NAME = /^[\p{L}\p{Nd}]{2,13}$/u;

// Nexon answers only for the composed form, so a name typed decomposed (a Mac, a pasted nickname) is composed first.
const canonicalName = (name) => String(name ?? "").normalize("NFC");
const isValidCharacterName = (name) => VALID_NAME.test(canonicalName(name));

// GMS opened in May 2005, so nothing predates it and nothing can join in the future.
const GAME_LAUNCH = "2005-05-11";

// How every join date is stored, and the format the jobs that read it parse.
const STORED_DATE = "MMM DD, YYYY";

/**
 * A join date as typed (04-28-2023, April 28 2023, 2023-04-28 or the stored form), in the stored form.
 *
 * @param {string} value
 * @returns {{date: string}|{reason: "invalid"|"future"|"tooEarly"}}
 */
function memberSinceFrom(value) {
  const joined = dayjs(value);
  if (!value || !joined.isValid()) return { reason: "invalid" };
  // A join date in the future or before the game existed quietly breaks every tenure calculation that
  // reads it later.
  if (joined.isAfter(dayjs())) return { reason: "future" };
  if (joined.isBefore(dayjs(GAME_LAUNCH))) return { reason: "tooEarly" };
  return { date: joined.format(STORED_DATE) };
}

/**
 * Link a new character to a member, starting from no scores.
 *
 * @param {{discordId: string, name: string, memberSince: string}} character - memberSince already stored-form.
 * @returns {Promise<boolean>} - false when the name is already linked to somebody.
 */
async function linkCharacter({ discordId, name, memberSince }) {
  if (await culvertSchema.exists({ "characters.name": nameMatch(name) })) return false;
  await culvertSchema.updateOne(
    { _id: String(discordId) },
    { $push: { characters: { name, memberSince, graphColor: "255,189,213", scores: [] } } },
    { upsert: true }
  );
  return true;
}

/**
 * Rename a character everywhere its name is stored: the character, the scan exceptions pointing at it,
 * any declared group naming it, and the finalized week snapshots. Without the snapshots, every week
 * before the rename keeps the dead name and the scanner reports the character as renamed or unlinked
 * against its own history.
 *
 * @param {string} oldName - The name as stored now.
 * @param {string} newName
 * @returns {Promise<{weeks: number}>} - How many week snapshots changed.
 */
async function renameCharacter(oldName, newName) {
  const old = nameMatch(oldName);
  await culvertSchema.updateOne({ "characters.name": old }, { $set: { "characters.$.name": newName } });
  await Promise.all([
    exceptionSchema.updateMany({ name: old }, { $set: { name: newName } }),
    culvertSchema.updateMany({ "group.main": old }, { $set: { "group.main": newName } }),
    culvertSchema.updateMany({ "group.scoresTo": old }, { $set: { "group.scoresTo": newName } }),
    culvertSchema.updateMany({ "group.characters": old }, { $set: { "group.characters.$": newName } }),
  ]);
  const weeks = await weekSchema.updateMany(
    { "scores.name": old },
    { $set: { "scores.$[entry].name": newName } },
    { arrayFilters: [{ "entry.name": old }] }
  );
  return { weeks: weeks.modifiedCount ?? 0 };
}

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
// Unlink and restore. An unlink writes the whole character and its scan exceptions into its action log
// line, and that line is what the Archived view lists and what a restore puts back, so /character and
// the panel must both go through these two.

const UNLINK_ACTION = "Unlink Character";

const isLinked = (name) => culvertSchema.exists({ "characters.name": nameMatch(name) });

/**
 * Unlink a character from its owner: the character and its scores leave the roster, its scan exceptions
 * are deleted, an owner left with none is removed, and the action log keeps a snapshot to restore from.
 *
 * @param {{ownerId: string, name: string, actorId: string|null, note?: string}} unlink - `note` is added to the log line.
 * @returns {Promise<{character: Object, scoreCount: number}|null>} - null when that owner has no such character.
 */
async function unlinkCharacter({ ownerId, name, actorId, note }) {
  const owner = await culvertSchema
    .findOne({ _id: String(ownerId), "characters.name": nameMatch(name) }, { "characters.$": 1 })
    .lean();
  const character = owner?.characters?.[0];
  if (!character) return null;

  // Captured before anything is removed, so a mistake can be undone rather than merely regretted.
  const exceptions = await exceptionSchema.find({ name: nameMatch(character.name) }).lean();

  // The snapshot is written first and has to succeed. Removing first meant one failed log write left
  // the character and its scores gone with nothing to restore.
  const scoreCount = character.scores?.length ?? 0;
  await actionLogSchema.create({
    action: UNLINK_ACTION,
    target: String(character.name),
    details: `Removed ${scoreCount} score(s) from ${character.name} (owner ${owner._id})${note ? ` | ${note}` : ""}`,
    category: "delete",
    actorId: actorId ? String(actorId) : null,
    snapshot: { ownerId: String(owner._id), character, exceptions },
    timestamp: new Date(),
  });

  const updated = await culvertSchema.findByIdAndUpdate(
    owner._id,
    { $pull: { characters: { name: nameMatch(character.name) } } },
    { new: true }
  );
  if (updated && updated.characters.length === 0) await culvertSchema.deleteOne({ _id: owner._id });
  await exceptionSchema.deleteMany({ name: nameMatch(character.name) });
  return { character, scoreCount };
}

/**
 * The most recent unlink of a name that still has something worth putting back. An unlink of a character
 * with no scores writes a snapshot too, and taking the newest blindly would let that empty one hide a
 * richer one underneath it: somebody unlinked, relinked fresh, then unlinked again.
 *
 * @param {string} name
 * @returns {Promise<Object|null>} - The action log entry.
 */
async function latestSnapshot(name) {
  const entries = await actionLogSchema
    .find({ action: UNLINK_ACTION, target: nameMatch(name), snapshot: { $ne: null } })
    .sort({ timestamp: -1 })
    .limit(10)
    .lean();
  return entries.find((entry) => entry.snapshot?.character?.scores?.length) ?? entries[0] ?? null;
}

/**
 * What a restore of a name would put back, or why it cannot. Read before asking for confirmation, then
 * handed to restoreSnapshot.
 *
 * @param {string} name
 * @returns {Promise<{entry: Object}|{refusal: "missing"}|{refusal: "linked", name: string}>}
 */
async function findRestorable(name) {
  const entry = await latestSnapshot(name);
  if (!entry?.snapshot?.character) return { refusal: "missing" };
  if (await isLinked(entry.snapshot.character.name)) return { refusal: "linked", name: entry.snapshot.character.name };
  return { entry };
}

/**
 * Put an unlinked character back on its owner with its scores and its scan exceptions, recreating the
 * owner's roster entry when the unlink removed it, and log it. Checks again that the name is free, since
 * someone may have linked it while the restore was being confirmed.
 *
 * @param {Object} entry - From findRestorable.
 * @param {string|null} actorId - Who restored it.
 * @returns {Promise<{refusal: "linked", name: string}|{name: string, ownerId: string, scoreCount: number, exceptionCount: number}>}
 */
async function restoreSnapshot(entry, actorId) {
  const { ownerId, character, exceptions = [] } = entry.snapshot;
  if (await isLinked(character.name)) return { refusal: "linked", name: character.name };

  await culvertSchema.findOneAndUpdate(
    { _id: ownerId },
    { _id: ownerId, $addToSet: { characters: character } },
    { upsert: true }
  );
  for (const { _id, ...exception } of exceptions) {
    await exceptionSchema
      .findOneAndUpdate({ name: exception.name, exception: exception.exception }, exception, { upsert: true })
      .catch(() => {});
  }

  const scoreCount = character.scores?.length ?? 0;
  await logAction({
    action: "Restore Character",
    target: String(character.name),
    details: `Restored ${character.name} to ${ownerId} with ${scoreCount} score(s), unlinked ${dayjs(entry.timestamp).format(STORED_DATE)}`,
    category: "create",
    actorId: actorId ? String(actorId) : null,
  });
  return { name: character.name, ownerId: String(ownerId), scoreCount, exceptionCount: exceptions.length };
}

module.exports = {
  VALID_NAME,
  canonicalName,
  isValidCharacterName,
  GAME_LAUNCH,
  STORED_DATE,
  UNLINK_ACTION,
  memberSinceFrom,
  linkCharacter,
  renameCharacter,
  isLinked,
  unlinkCharacter,
  latestSnapshot,
  findRestorable,
  restoreSnapshot,
};

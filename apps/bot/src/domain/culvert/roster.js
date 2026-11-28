const dayjs = require("dayjs");
const culvertSchema = require("../../schemas/culvertSchema.js");
const exceptionSchema = require("../../schemas/exceptionSchema.js");
const weekSchema = require("../../schemas/weekSchema.js");
const { nameMatch } = require("./utils.js");

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
// Linking and renaming characters, shared by /character and the webapp's character routes. The webapp
// once renamed only the character itself, so its scan exceptions, group and finalized weeks kept
// pointing at a name that no longer existed.

// MapleStory names are alphanumeric. Checked before anything reaches the database or the rankings API.
const VALID_NAME = /^[A-Za-z0-9]{2,13}$/;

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

module.exports = { VALID_NAME, GAME_LAUNCH, STORED_DATE, memberSinceFrom, linkCharacter, renameCharacter };

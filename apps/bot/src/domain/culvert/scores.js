const culvertSchema = require("../../schemas/culvertSchema.js");

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
// Setting a character's score for a week. Every writer goes through here: /scan and the webapp
// scanner, /gpq, /character correct and the scores API.
//
// Each of them used to read the character, decide "add" or "replace" from what it saw, then write. Two
// writes that both read "no score yet" (two screenshots showing the same row, sent at once by the
// webapp) both added one, and $addToSet never caught it because every score gets its own _id. So the
// decision is made by the database instead: the push only matches a character with no score for that
// week, and the set only matches one that has it. Whichever order they run in, and however many run
// at once, a week ends with one entry holding the last value written.

/**
 * The two updates that set one week's score, in the shape bulkWrite takes.
 *
 * @param {string} name - The character's stored name, exactly as cased.
 * @param {string} week - The week's Wednesday, YYYY-MM-DD.
 * @param {number} score
 * @param {string} [ownerId] - The owner's Discord id, to narrow the write to their document.
 * @returns {{push: Object, set: Object}}
 */
function weekScoreOps(name, week, score, ownerId) {
  const owner = ownerId ? { _id: String(ownerId) } : {};
  return {
    push: {
      filter: { ...owner, characters: { $elemMatch: { name, "scores.date": { $ne: week } } } },
      update: { $push: { "characters.$[c].scores": { date: week, score } } },
      arrayFilters: [{ "c.name": name }],
    },
    set: {
      filter: { ...owner, characters: { $elemMatch: { name, "scores.date": week } } },
      update: { $set: { "characters.$[c].scores.$[s].score": score } },
      arrayFilters: [{ "c.name": name }, { "s.date": week }],
    },
  };
}

/**
 * Set one character's score for one week.
 *
 * @returns {Promise<{created: boolean, found: boolean}>} - created when the week had no score before;
 *   found is false when no character by that name exists.
 */
async function setWeekScore(name, week, score, ownerId) {
  const { push, set } = weekScoreOps(name, week, score, ownerId);
  const added = await culvertSchema.updateOne(push.filter, push.update, { arrayFilters: push.arrayFilters });
  if (added.matchedCount > 0) return { created: true, found: true };
  const changed = await culvertSchema.updateOne(set.filter, set.update, { arrayFilters: set.arrayFilters });
  return { created: false, found: changed.matchedCount > 0 };
}

/**
 * Set many scores for one week in a single round trip, as a scan does.
 *
 * The push and the set of each score are both sent. After a push the set writes the same value again,
 * and with no push the set is the write, so the result is right in any order the server runs them.
 *
 * @param {Array<{name: string, score: number, discordId?: string}>} entries - resolveScan's saves.
 * @param {string} week
 */
async function setWeekScores(entries, week) {
  const ops = (entries ?? []).flatMap(({ name, score, discordId }) => {
    const { push, set } = weekScoreOps(name, week, score, discordId);
    return [{ updateOne: push }, { updateOne: set }];
  });
  if (ops.length > 0) await culvertSchema.bulkWrite(ops, { ordered: false });
}

module.exports = { weekScoreOps, setWeekScore, setWeekScores };

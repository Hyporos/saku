const culvertSchema = require("../../schemas/culvertSchema.js");
const { nameMatch } = require("./utils.js");

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
// A character holds at most one score per week. That is the only rule here, and it now lives in one
// place because the five call sites that wrote a score each enforced it themselves, slightly
// differently, and two of them could not enforce it at all.
//
// How the duplicates got in: every writer read the character first and then chose between inserting
// and correcting. The webapp scanner reads its "already scored this week" set once per request,
// before the loop, so nothing it queued could see what the rest of the same batch was inserting —
// and two screenshots uploaded in parallel each decided the week was empty. Fifteen characters ended
// up holding 2026-07-29 twice, same score, two subdocument ids.
//
// The insert those paths queued was `$addToSet`, which reads as a safeguard and is not one. Mongoose
// stamps an `_id` onto every stored subdocument, so the `{score, date}` being added is never equal to
// the `{date, score, _id}` already in the array, and it appends every single time. It cannot dedupe a
// subdocument and never could.
//
// So nothing is read first. Both statements are unconditional, and each is inert in the case the
// other one handles: the `$set` has no matching `dateElem` when that week is absent, and the `$push`
// is filtered on the week being absent so it has no matching document when it is present. Whichever
// order they arrive in, and however many times they run, the result is one row for that week.

/**
 * The two statements that write one week's score, for a caller batching into `bulkWrite`.
 *
 * Returned as ops rather than executed so the scanner keeps writing the whole screenshot in a single
 * round trip — it replaced a query per character for exactly that reason. Emitting these twice for
 * the same character and week is safe: the second `$push` finds no document to push to.
 *
 * `$elemMatch` is what makes the guard correct, and a dotted `"characters.scores.date"` would not be.
 * The conditions have to hold on the *same* array element, or a user whose other character is missing
 * that week satisfies the filter and the push lands on the wrong one.
 *
 * @param {string} name - The character's name, in any case.
 * @param {string} date - The week's Wednesday, "YYYY-MM-DD".
 * @param {number} score - The score to store.
 * @param {Object} [scope] - Extra query fields, e.g. `{ _id: discordId }` to pin the write to one user.
 * @returns {Array<Object>} - bulkWrite operations, in the order they must run.
 */
function scoreWriteOps(name, date, score, scope = {}) {
  const match = nameMatch(name);

  return [
    {
      updateOne: {
        filter: { ...scope, "characters.name": match },
        update: { $set: { "characters.$[nameElem].scores.$[dateElem].score": score } },
        arrayFilters: [{ "nameElem.name": match }, { "dateElem.date": date }],
      },
    },
    {
      updateOne: {
        filter: { ...scope, characters: { $elemMatch: { name: match, "scores.date": { $ne: date } } } },
        update: { $push: { "characters.$[nameElem].scores": { date, score } } },
        arrayFilters: [{ "nameElem.name": match }],
      },
    },
  ];
}

/**
 * Write one week's score for a character, whether or not that week already has one.
 *
 * @param {string} name - The character's name, in any case.
 * @param {string} date - The week's Wednesday, "YYYY-MM-DD".
 * @param {number} score - The score to store.
 * @param {Object} [scope] - Extra query fields, e.g. `{ _id: discordId }` to pin the write to one user.
 * @returns {Promise<"created"|"updated"|"unchanged">} - "unchanged" also covers rewriting a week with
 *   the score it already had, and a name nobody holds.
 */
async function writeScore(name, date, score, scope = {}) {
  const [correct, insert] = scoreWriteOps(name, date, score, scope);

  const corrected = await culvertSchema.updateOne(correct.updateOne.filter, correct.updateOne.update, {
    arrayFilters: correct.updateOne.arrayFilters,
  });
  const inserted = await culvertSchema.updateOne(insert.updateOne.filter, insert.updateOne.update, {
    arrayFilters: insert.updateOne.arrayFilters,
  });

  // Read off what actually changed rather than what was expected to: rewriting a week with the score
  // it already had modifies nothing, and reporting that as an update would be a lie the callers log.
  if (inserted.modifiedCount > 0) return "created";
  return corrected.modifiedCount > 0 ? "updated" : "unchanged";
}

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

module.exports = { scoreWriteOps, writeScore };

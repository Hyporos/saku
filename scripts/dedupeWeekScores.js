require("dotenv").config();
const mongoose = require("mongoose");
const culvertSchema = require("../src/schemas/culvertSchema.js");

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
// Finds characters with more than one score for the same week, left by scans that wrote a row twice
// before every writer went through domain/culvert/scores.js.
//
// Reads only, unless you ask otherwise:
//   node scripts/dedupeWeekScores.js           list every duplicated week, change nothing
//   node scripts/dedupeWeekScores.js --apply   remove the extra copies where every copy holds the same
//                                              score; weeks whose copies differ are listed for a bee to
//                                              settle by hand (the webapp score editor shows each row)
//
// Safe to run twice: once a week holds one entry it is no longer listed.

/**
 * Every week a character holds more than one score for, split into the ones that can be cleaned
 * without a judgement call and the ones that cannot.
 *
 * @param {Array<{_id: string, characters: Array}>} docs - Culvert documents.
 * @returns {{same: Array, differing: Array}} - same: copies all equal, `remove` holds the extra ids.
 */
function planDedupe(docs) {
  const same = [];
  const differing = [];

  for (const doc of docs ?? []) {
    for (const character of doc.characters ?? []) {
      const byWeek = new Map();
      for (const score of character.scores ?? []) {
        if (!byWeek.has(score.date)) byWeek.set(score.date, []);
        byWeek.get(score.date).push(score);
      }

      for (const [week, entries] of byWeek) {
        if (entries.length < 2) continue;
        const row = { ownerId: String(doc._id), name: character.name, week, scores: entries.map((e) => e.score) };
        // A copy with no _id cannot be pulled on its own: `_id: {$in: [null]}` matches every id-less
        // score the character has, other weeks included. So an id-less copy is the one kept, and two
        // of them go to the by-hand list.
        const withoutId = entries.filter((e) => e._id == null).length;
        if (withoutId > 1) {
          differing.push({ ...row, reason: "copies have no id" });
        } else if (entries.every((e) => e.score === entries[0].score)) {
          const withId = entries.filter((e) => e._id != null);
          same.push({ ...row, remove: (withoutId ? withId : withId.slice(1)).map((e) => e._id) });
        } else {
          differing.push(row);
        }
      }
    }
  }

  return { same, differing };
}

async function main() {
  const apply = process.argv.includes("--apply");
  await mongoose.connect(process.env.MONGO_URI);

  const docs = await culvertSchema.find({ "characters.scores.1": { $exists: true } }, { characters: 1 }).lean();
  const { same, differing } = planDedupe(docs);

  console.log(`${same.length} duplicated week(s) where every copy is the same score${apply ? "" : " (would be cleaned with --apply)"}:`);
  for (const row of same) console.log(`  ${row.name}  ${row.week}  ${row.scores.join(" / ")}`);

  console.log(`\n${differing.length} duplicated week(s) whose copies differ, to settle by hand:`);
  for (const row of differing) {
    console.log(`  ${row.name}  ${row.week}  ${row.scores.join(" / ")}  (owner ${row.ownerId})${row.reason ? `  ${row.reason}` : ""}`);
  }

  if (apply) {
    let removed = 0;
    for (const row of same) {
      const result = await culvertSchema.updateOne(
        { _id: row.ownerId },
        { $pull: { "characters.$[c].scores": { _id: { $in: row.remove } } } },
        { arrayFilters: [{ "c.name": row.name }] }
      );
      if (result.modifiedCount > 0) removed += row.remove.length;
    }
    console.log(`\nRemoved ${removed} extra score entr${removed === 1 ? "y" : "ies"}.`);
  }

  await mongoose.disconnect();
}

if (require.main === module) {
  main().catch(async (error) => {
    console.error("Error - dedupe failed:", error);
    await mongoose.disconnect().catch(() => {});
    process.exit(1);
  });
}

module.exports = { planDedupe };

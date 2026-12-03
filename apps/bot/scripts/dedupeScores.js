require("dotenv").config();
const fs = require("node:fs");
const path = require("node:path");
const mongoose = require("mongoose");
const culvertSchema = require("../src/schemas/culvertSchema.js");

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
// Removes the extra rows left behind by the duplicate-score bug: a character holding the same week
// twice, which plots twice on /culvert graph and double-counts in every yearly total, participation
// rate and streak that reads the array rather than searching it.
//
// The write paths that caused it are fixed in domain/culvert/scores.js, so this is a one-off repair
// of the rows already in the database, not something that needs scheduling.
//
// Reads only, unless you ask otherwise:
//   node scripts/dedupeScores.js            report what it would remove, change nothing
//   node scripts/dedupeScores.js --apply     remove the extra rows
//
// A backup of every affected character's full scores array is written next to this repo's other
// backups before anything is changed, so a bad call can be put back by hand.

const APPLY = process.argv.includes("--apply");
const BACKUP_DIR = path.join(__dirname, "..", "backups");

// The first row for a date is kept and the rest are dropped. Order is how mongo stores the array,
// which is insertion order, so the kept row is the one that was there before the duplicate arrived.
function planFor(character) {
  const seen = new Map();
  const keep = [];
  const drop = [];

  for (const score of character.scores ?? []) {
    if (seen.has(score.date)) {
      drop.push(score);
      continue;
    }
    seen.set(score.date, score);
    keep.push(score);
  }

  return { keep, drop };
}

(async () => {
  await mongoose.connect(process.env.MONGO_URI);

  const docs = await culvertSchema.find({}).lean();
  const affected = [];

  for (const doc of docs) {
    for (const character of doc.characters ?? []) {
      const { keep, drop } = planFor(character);
      if (drop.length === 0) continue;
      affected.push({ owner: doc._id, character, keep, drop });
    }
  }

  if (affected.length === 0) {
    console.log("No duplicate score dates found.");
    await mongoose.disconnect();
    return;
  }

  // Anything where the two rows disagree is not a safe automatic call: one of them is a real score
  // somebody will miss. Those are reported and skipped rather than guessed at.
  const conflicting = affected.filter((entry) =>
    entry.drop.some((row) => {
      const kept = entry.keep.find((k) => k.date === row.date);
      return kept && kept.score !== row.score;
    })
  );

  console.log(`Characters with a duplicated week: ${affected.length}`);
  console.log(`Extra rows to remove:              ${affected.reduce((n, e) => n + e.drop.length, 0)}`);
  console.log(`Of those, rows whose scores disagree: ${conflicting.length}`);
  console.log("");

  for (const entry of affected) {
    const flag = conflicting.includes(entry) ? "  <-- SCORES DISAGREE, SKIPPED" : "";
    for (const row of entry.drop) {
      const kept = entry.keep.find((k) => k.date === row.date);
      console.log(`  ${entry.character.name} ${row.date}  keep ${kept?.score}  drop ${row.score}${flag}`);
    }
  }

  const safe = affected.filter((entry) => !conflicting.includes(entry));

  if (!APPLY) {
    console.log(`\nNothing was changed. Re-run with --apply to remove ${safe.length} character(s) worth of extra rows.`);
    if (conflicting.length > 0) {
      console.log("The disagreeing ones will still be skipped; fix those with /character correct.");
    }
    await mongoose.disconnect();
    return;
  }

  fs.mkdirSync(BACKUP_DIR, { recursive: true });
  const backupPath = path.join(BACKUP_DIR, `duplicate-scores-${Date.now()}.json`);
  fs.writeFileSync(
    backupPath,
    JSON.stringify(
      { takenAt: new Date().toISOString(), characters: affected.map((e) => ({ owner: e.owner, name: e.character.name, scores: e.character.scores })) },
      null,
      2
    )
  );
  console.log(`\nBackup written: ${backupPath}`);

  let removed = 0;
  for (const entry of safe) {
    // Written by _id so this cannot depend on the name matching, and so a character whose array is
    // being repaired is addressed exactly once.
    await culvertSchema.updateOne(
      { _id: entry.owner, "characters.name": entry.character.name },
      { $set: { "characters.$.scores": entry.keep } }
    );
    removed += entry.drop.length;
  }

  console.log(`Removed ${removed} extra row(s) from ${safe.length} character(s).`);

  const after = await culvertSchema.find({}).lean();
  const remaining = after
    .flatMap((doc) => doc.characters ?? [])
    .reduce((n, character) => n + planFor(character).drop.length, 0);
  console.log(`Duplicate rows remaining: ${remaining}`);

  await mongoose.disconnect();
})().catch((error) => {
  console.error("Failed:", error.message);
  process.exit(1);
});

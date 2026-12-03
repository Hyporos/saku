require("dotenv").config();
const mongoose = require("mongoose");
const culvertSchema = require("../src/schemas/culvertSchema.js");
const { writeScore, scoreWriteOps } = require("../src/domain/culvert/scores.js");

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
// One score per character per week. Five call sites used to enforce that by reading the character and
// branching, which is a race, and the scan paths guarded the insert with $addToSet, which cannot work
// on a subdocument at all. Fifteen characters ended up holding 2026-07-29 twice.
//
// Against a real database on purpose: the whole fix is which documents Mongo's own array filters
// touch, and a stubbed collection would only be testing the assumption that broke in the first place.
// Synthetic ids in the 98... range, removed either side, the same as tests/levels.js.

const TEST_ID = "980000000000000101";
const CHAR = "ZzTestGuardChar";
const WEEK = "2026-07-29";
const OTHER = "2026-08-05";

let failures = 0;
const check = (name, ok, detail = "") => {
  console.log(`${ok ? "pass" : "FAIL"}  ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures++;
};
const eq = (name, actual, expected) =>
  check(name, actual === expected, actual === expected ? "" : `got ${JSON.stringify(actual)}, expected ${JSON.stringify(expected)}`);

const rowsFor = async (date) => {
  const doc = await culvertSchema.findById(TEST_ID).lean();
  return (doc?.characters?.[0]?.scores ?? []).filter((s) => s.date === date);
};

const reset = async (scores) => {
  await culvertSchema.deleteMany({ _id: TEST_ID });
  await culvertSchema.create({
    _id: TEST_ID,
    characters: [{ name: CHAR, memberSince: "Jan 01, 2020", graphColor: "255,189,213", scores }],
  });
};

(async () => {
  await mongoose.connect(process.env.MONGO_URI);
  try {
    // ⎯⎯ Correcting a week that already has a score ⎯⎯ //
    await reset([{ date: WEEK, score: 100 }]);
    eq("an existing week reports updated", await writeScore(CHAR, WEEK, 200), "updated");
    {
      const rows = await rowsFor(WEEK);
      eq("...and is still a single row", rows.length, 1);
      eq("...holding the new score", rows[0]?.score, 200);
    }

    // Re-submitting an identical score changes nothing, and must not add a row either.
    eq("an identical rewrite reports unchanged", await writeScore(CHAR, WEEK, 200), "unchanged");
    eq("...and still a single row", (await rowsFor(WEEK)).length, 1);

    // ⎯⎯ A week with no score yet ⎯⎯ //
    eq("a new week reports created", await writeScore(CHAR, OTHER, 300), "created");
    eq("...as one row", (await rowsFor(OTHER)).length, 1);
    eq("...and leaves the other week alone", (await rowsFor(WEEK)).length, 1);

    // ⎯⎯ The bug itself: the same week written twice with nothing read in between ⎯⎯ //
    // This is what two images uploaded in parallel did. Both saw the week as absent.
    await reset([]);
    await Promise.all([writeScore(CHAR, WEEK, 179770), writeScore(CHAR, WEEK, 179770)]);
    eq("two concurrent writes leave one row", (await rowsFor(WEEK)).length, 1);

    // ⎯⎯ The same week queued twice inside one bulkWrite ⎯⎯ //
    // One screenshot reading the same character on two rows did this without any concurrency.
    // Both orderings are checked because the scanner writes with `ordered: false`, which leaves Mongo
    // free to run the batch in any order: the guard has to hold on the document lock alone, not on
    // the ops happening to arrive in the order they were queued.
    for (const ordered of [true, false]) {
      await reset([]);
      await culvertSchema.bulkWrite([...scoreWriteOps(CHAR, WEEK, 500), ...scoreWriteOps(CHAR, WEEK, 500)], {
        ordered,
      });
      const rows = await rowsFor(WEEK);
      eq(`a doubled bulk write leaves one row (ordered: ${ordered})`, rows.length, 1);
      eq("...holding the score", rows[0]?.score, 500);
    }

    // A later op in the same batch correcting the same week must win, not duplicate.
    await reset([]);
    await culvertSchema.bulkWrite([...scoreWriteOps(CHAR, WEEK, 500), ...scoreWriteOps(CHAR, WEEK, 600)]);
    {
      const rows = await rowsFor(WEEK);
      eq("a corrected repeat stays one row", rows.length, 1);
      eq("...holding the later score", rows[0]?.score, 600);
    }

    // ⎯⎯ Scope, which is how /culvert gpq pins a write to the caller ⎯⎯ //
    await reset([]);
    eq(
      "a write scoped to the wrong user does nothing",
      await writeScore(CHAR, WEEK, 900, { _id: "980000000000000999" }),
      "unchanged"
    );
    eq("...and adds no row", (await rowsFor(WEEK)).length, 0);
    eq("a write scoped to the right user lands", await writeScore(CHAR, WEEK, 900, { _id: TEST_ID }), "created");
    eq("...as one row", (await rowsFor(WEEK)).length, 1);

    // ⎯⎯ Case, since a scanned name arrives in whatever case OCR read it ⎯⎯ //
    eq("a differently cased name finds the same week", await writeScore(CHAR.toLowerCase(), WEEK, 950), "updated");
    {
      const rows = await rowsFor(WEEK);
      eq("...without adding a row", rows.length, 1);
      eq("...and updates it", rows[0]?.score, 950);
    }

    // A name nobody holds must not create a character or throw.
    eq("an unknown character writes nothing", await writeScore("ZzNoSuchCharacter", WEEK, 1), "unchanged");
  } finally {
    await culvertSchema.deleteMany({ _id: TEST_ID });
    await mongoose.disconnect();
  }

  console.log(failures ? `\n${failures} FAILED` : "\nall passed");
  process.exit(failures ? 1 : 0);
})();

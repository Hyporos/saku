const culvertSchema = require("../src/schemas/culvertSchema.js");
const weekSchema = require("../src/schemas/weekSchema.js");
const {
  planSnapshotChange,
  snapshotNote,
  setWeekScore,
  replaceWeekScore,
  deleteWeekScore,
  updateScoreById,
  deleteScoreById,
  setWeekScores,
  syncWeekSnapshot,
} = require("../src/domain/culvert/scores.js");

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
// Every score write keeps a finalized week's saved copy true: its entries, total and submitted, which
// /weekly, the rankings' week views and the guild median read. An open week has no copy to touch. No
// database: the week documents live in a stand-in that applies the same filters the real writes send.
//
// Run: node tests/weekSnapshot.js

let failures = 0;
const check = (name, ok, detail = "") => {
  console.log(`${ok ? "pass" : "FAIL"}  ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures++;
};
const eq = (name, actual, expected) =>
  check(name, JSON.stringify(actual) === JSON.stringify(expected), `got ${JSON.stringify(actual)}, expected ${JSON.stringify(expected)}`);

// ⎯⎯ The pure plan ⎯⎯ //

{
  const record = { week: "2026-11-18", scores: [{ name: "Katie", score: 100 }, { name: "Zero", score: 0 }], submitted: 2, total: 3 };
  eq("an edit changes the score and keeps the counts", planSnapshotChange(record, [{ name: "katie", score: 50 }]), {
    changed: true,
    scores: [{ name: "Katie", score: 50 }, { name: "Zero", score: 0 }],
    submitted: 2,
    total: 3,
  });
  eq("the same value is no change", planSnapshotChange(record, [{ name: "Katie", score: 100 }]).changed, false);
  eq("a delete leaves the total and lowers submitted", planSnapshotChange(record, [{ name: "Zero", score: null }]), {
    changed: true,
    scores: [{ name: "Katie", score: 100 }],
    submitted: 1,
    total: 3,
  });
  eq("deleting someone not in the copy is no change", planSnapshotChange(record, [{ name: "Nobody", score: null }]).changed, false);
  const missed = planSnapshotChange(record, [{ name: "Missed", score: 70, memberSince: "Jan 01, 2025" }]);
  eq("a missed member who scores: submitted up, total stays", [missed.submitted, missed.total, missed.scores[1]], [3, 3, { name: "Missed", score: 70 }]);
  const later = planSnapshotChange(record, [{ name: "Newcomer", score: 10, memberSince: "Nov 23, 2026" }]);
  eq("a later joiner who scores joins the total", [later.submitted, later.total], [3, 4]);
  eq("the input is not changed", record.scores.length, 2);
}

eq("no note when nothing finalized changed", snapshotNote({ week: "2026-11-25", changed: false }, null), "");
eq("a note per finalized week changed", snapshotNote({ week: "2026-11-18", changed: true }), " | Finalized week 2026-11-18 updated");
check("a failed copy says so", snapshotNote({ week: "2026-11-18", changed: false, failed: true }).includes("NOT updated"));

// ⎯⎯ Stand-ins for the two collections ⎯⎯ //

const clone = (value) => JSON.parse(JSON.stringify(value));
const query = (value) => ({ lean: async () => clone(value) });
let weeks;
let roster;
let weekWrites;
let failWeekWrite = false;

const findCharacter = (name) => {
  for (const doc of roster) for (const c of doc.characters) if (c.name === name) return c;
  return null;
};

weekSchema.findOne = (filter) => query(weeks.find((w) => w.week === filter.week && (filter.finalized === undefined || w.finalized === filter.finalized)) ?? null);
weekSchema.updateOne = async (filter, update) => {
  if (failWeekWrite) throw new Error("connection lost");
  const week = weeks.find((w) => w._id === filter._id);
  const same = week && week.submitted === filter.submitted && week.total === filter.total && JSON.stringify(week.scores) === JSON.stringify(filter.scores);
  if (!same) return { matchedCount: 0 };
  Object.assign(week, clone(update.$set));
  weekWrites++;
  return { matchedCount: 1 };
};
culvertSchema.find = (filter) => {
  const names = filter["characters.name"].$in.map((rule) => new RegExp(rule.$regex, rule.$options));
  return query(roster.map((doc) => ({ characters: doc.characters.filter((c) => names.some((re) => re.test(c.name))) })));
};
// Only the shapes the writers send: the guarded push and set, the pull by week, and the by-id set and pull.
culvertSchema.updateOne = async (filter, update, options = {}) => {
  if (filter.characters?.$elemMatch) {
    const { name, "scores.date": rule } = filter.characters.$elemMatch;
    const character = findCharacter(name);
    const has = character?.scores.some((s) => s.date === (typeof rule === "string" ? rule : rule.$ne));
    if (!character || (typeof rule === "string" ? !has : has)) return { matchedCount: 0 };
    if (update.$push) character.scores.push(clone(update.$push["characters.$[c].scores"]));
    else for (const s of character.scores) if (s.date === rule) s.score = update.$set["characters.$[c].scores.$[s].score"];
    return { matchedCount: 1 };
  }
  if (filter["characters.name"]) {
    const character = findCharacter(filter["characters.name"]);
    if (!character) return { matchedCount: 0 };
    character.scores = character.scores.filter((s) => s.date !== update.$pull["characters.$.scores"].date);
    return { matchedCount: 1 };
  }
  const id = filter["characters.scores._id"];
  for (const doc of roster) {
    for (const c of doc.characters) {
      const s = c.scores.find((x) => x._id === id);
      if (!s) continue;
      if (update.$pull) c.scores = c.scores.filter((x) => x._id !== id);
      else {
        if (update.$set["characters.$[].scores.$[s].score"] !== undefined) s.score = update.$set["characters.$[].scores.$[s].score"];
        if (update.$set["characters.$[].scores.$[s].date"] !== undefined) s.date = update.$set["characters.$[].scores.$[s].date"];
      }
      check("by-id writes match on the id", options.arrayFilters === undefined || JSON.stringify(options.arrayFilters).includes(id));
      return { matchedCount: 1 };
    }
  }
  return { matchedCount: 0 };
};
culvertSchema.bulkWrite = async (ops) => {
  for (const { updateOne } of ops) await culvertSchema.updateOne(updateOne.filter, updateOne.update, { arrayFilters: updateOne.arrayFilters });
};

function reset() {
  weekWrites = 0;
  failWeekWrite = false;
  roster = [
    {
      _id: "111",
      characters: [
        { name: "Katie", memberSince: "Jan 01, 2025", scores: [{ _id: "k18", date: "2026-11-18", score: 100 }, { _id: "k25", date: "2026-11-25", score: 40 }] },
        { name: "Missed", memberSince: "Jan 01, 2025", scores: [] },
      ],
    },
    { _id: "222", characters: [{ name: "Zero", memberSince: "Jan 01, 2025", scores: [{ _id: "z18", date: "2026-11-18", score: 0 }] }] },
  ];
  weeks = [
    { _id: "w11", week: "2026-11-11", finalized: true, submitted: 0, total: 3, scores: [] },
    { _id: "w18", week: "2026-11-18", finalized: true, submitted: 2, total: 3, scores: [{ name: "Katie", score: 100 }, { name: "Zero", score: 0 }] },
    { _id: "w25", week: "2026-11-25", finalized: false, submitted: 0, total: 0, scores: [] },
  ];
}
const week = (key) => {
  const { scores, submitted, total } = weeks.find((w) => w.week === key);
  return { scores, submitted, total };
};

(async () => {
  reset();
  const edit = await setWeekScore("Katie", "2026-11-18", 120, "111");
  eq("an edit on a finalized week updates its copy", week("2026-11-18"), { scores: [{ name: "Katie", score: 120 }, { name: "Zero", score: 0 }], submitted: 2, total: 3 });
  check("and says so for the log", snapshotNote(edit.snapshot).includes("Finalized week 2026-11-18 updated"));

  reset();
  await replaceWeekScore("Zero", "2026-11-18", 30);
  eq("a panel edit by week updates the copy", week("2026-11-18").scores, [{ name: "Katie", score: 100 }, { name: "Zero", score: 30 }]);

  reset();
  await setWeekScore("Missed", "2026-11-18", 70, "111");
  eq("a missed member's new score is counted", week("2026-11-18"), {
    scores: [{ name: "Katie", score: 100 }, { name: "Missed", score: 70 }, { name: "Zero", score: 0 }],
    submitted: 3,
    total: 3,
  });

  reset();
  const removed = await deleteWeekScore("Zero", "2026-11-18");
  eq("a delete leaves the copy, total and submitted right", week("2026-11-18"), { scores: [{ name: "Katie", score: 100 }], submitted: 1, total: 3 });
  check("the delete is noted", removed.snapshot.changed);

  reset();
  await deleteScoreById("k18", { name: "Katie", date: "2026-11-18" });
  eq("a delete by id leaves the copy right", week("2026-11-18"), { scores: [{ name: "Zero", score: 0 }], submitted: 1, total: 3 });

  reset();
  const moved = await updateScoreById("k18", { name: "Katie", date: "2026-11-18", score: 100 }, { date: "2026-11-11", score: 90 });
  eq("a date move takes it out of the old week", week("2026-11-18"), { scores: [{ name: "Zero", score: 0 }], submitted: 1, total: 3 });
  eq("and puts it in the new one", week("2026-11-11"), { scores: [{ name: "Katie", score: 90 }], submitted: 1, total: 3 });
  eq("both weeks are noted", moved.snapshots.map((s) => s.changed), [true, true]);

  reset();
  const open = await setWeekScore("Katie", "2026-11-25", 60, "111");
  eq("an edit on an open week touches no copy", [weekWrites, week("2026-11-25").scores, open.snapshot.changed], [0, [], false]);
  eq("the score itself is still saved", findCharacter("Katie").scores.find((s) => s.date === "2026-11-25").score, 60);
  await updateScoreById("k25", { name: "Katie", date: "2026-11-25", score: 60 }, { score: 65 });
  eq("an id edit on an open week touches no copy", weekWrites, 0);

  reset();
  await setWeekScores([{ name: "Katie", score: 110, discordId: "111" }, { name: "Missed", score: 5, discordId: "111" }], "2026-11-18");
  eq("a rescan updates the copy once for the batch", [weekWrites, week("2026-11-18").submitted, week("2026-11-18").scores[0]], [1, 3, { name: "Katie", score: 110 }]);

  reset();
  failWeekWrite = true;
  const failed = await setWeekScore("Katie", "2026-11-18", 130, "111");
  eq("if the copy can't be written the score stays saved", findCharacter("Katie").scores.find((s) => s.date === "2026-11-18").score, 130);
  check("and the log line says the week was not updated", snapshotNote(failed.snapshot).includes("NOT updated"));
  failWeekWrite = false;
  await setWeekScore("Katie", "2026-11-18", 130, "111");
  eq("saving it again brings the copy in step", week("2026-11-18").scores[0], { name: "Katie", score: 130 });

  reset();
  // Another writer changes the copy between the read and the write: the guarded write misses and
  // the writer reads again, so neither change is lost.
  const realFindOne = weekSchema.findOne;
  let raced = false;
  weekSchema.findOne = (filter) => {
    const result = realFindOne(filter);
    if (!raced) {
      raced = true;
      const w = weeks.find((x) => x.week === "2026-11-18");
      return { lean: async () => { const read = await result.lean(); w.scores = [{ name: "Katie", score: 100 }, { name: "Zero", score: 9 }]; return read; } };
    }
    return result;
  };
  await setWeekScore("Katie", "2026-11-18", 101, "111");
  weekSchema.findOne = realFindOne;
  eq("two writers at once both land", week("2026-11-18").scores, [{ name: "Katie", score: 101 }, { name: "Zero", score: 9 }]);

  reset();
  // Two writers on one character: A's roster write lands first, B's second (the roster keeps B's 7),
  // but A's copy write runs last. The copy follows the roster, not A's stale value.
  findCharacter("Katie").scores.find((s) => s.date === "2026-11-18").score = 7;
  await syncWeekSnapshot("2026-11-18", [{ name: "Katie", score: 5 }]);
  eq("a late copy write takes the roster's value", week("2026-11-18").scores, [{ name: "Katie", score: 7 }, { name: "Zero", score: 0 }]);

  reset();
  await syncWeekSnapshot("2026-11-18", [{ name: "Gone", score: 50 }]);
  eq("a name the roster no longer has leaves the copy alone", [weekWrites, week("2026-11-18").submitted], [0, 2]);

  console.log(failures === 0 ? "\nall passed" : `\n${failures} failed`);
  process.exit(failures === 0 ? 0 : 1);
})();

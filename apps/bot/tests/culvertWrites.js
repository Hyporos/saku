const culvertSchema = require("../src/schemas/culvertSchema.js");
const exceptionSchema = require("../src/schemas/exceptionSchema.js");
const weekSchema = require("../src/schemas/weekSchema.js");
const { weekScoreOps } = require("../src/domain/culvert/scores.js");
const { validWeek, getResetDates } = require("../src/domain/culvert/utils.js");
const { planFinalize, dumpsToPrune, writeRosterDump, ROSTER_DUMPS_KEPT } = require("../src/domain/culvert/finalize.js");
const { renameCharacter, memberSinceFrom } = require("../src/domain/culvert/roster.js");
const { planDedupe } = require("../scripts/dedupeWeekScores.js");

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
// The writes that decide what a week holds: one score per character per week, finalize's counts, the
// week keys every writer accepts, and a rename reaching everything that stores the name. No database:
// score writes run against a stand-in that applies the same filter and update the real ones send.
//
// Run: node tests/culvertWrites.js

let failures = 0;
const check = (name, ok, detail = "") => {
  console.log(`${ok ? "pass" : "FAIL"}  ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures++;
};
const eq = (name, actual, expected) =>
  check(name, JSON.stringify(actual) === JSON.stringify(expected), `got ${JSON.stringify(actual)}, expected ${JSON.stringify(expected)}`);

// ⎯⎯ A stand-in for one culvert document ⎯⎯ //

// Applies exactly the shapes weekScoreOps builds, and refuses anything else so a change to them can't
// pass here unnoticed. Mongo applies each update to a document atomically, so running ops one after
// another in any order is what two overlapping requests look like to the data.
function apply(doc, { filter, update, arrayFilters }) {
  if (filter._id !== undefined && filter._id !== doc._id) return false;
  const { name, "scores.date": dateRule } = filter.characters.$elemMatch;
  const hasWeek = (c, week) => c.scores.some((s) => s.date === week);
  const matches = (c) =>
    c.name === name && (typeof dateRule === "string" ? hasWeek(c, dateRule) : !hasWeek(c, dateRule.$ne));
  if (!doc.characters.some(matches)) return false;

  const character = doc.characters.find((c) => c.name === arrayFilters[0]["c.name"]);
  if (update.$push) {
    const [[path, value]] = Object.entries(update.$push);
    if (path !== "characters.$[c].scores") throw new Error(`unexpected push ${path}`);
    character.scores.push({ ...value });
  } else {
    const [[path, value]] = Object.entries(update.$set);
    if (path !== "characters.$[c].scores.$[s].score") throw new Error(`unexpected set ${path}`);
    for (const s of character.scores) if (s.date === arrayFilters[1]["s.date"]) s.score = value;
  }
  return true;
}

const fresh = () => ({ _id: "111", characters: [{ name: "Katie", scores: [{ date: "2026-11-11", score: 50 }] }] });
const permutations = (items) =>
  items.length <= 1 ? [items] : items.flatMap((item, i) => permutations([...items.slice(0, i), ...items.slice(i + 1)]).map((rest) => [item, ...rest]));
const weekEntries = (doc, week) => doc.characters[0].scores.filter((s) => s.date === week);

// ⎯⎯ One score per week, however the writes overlap ⎯⎯ //

{
  // Two scans of overlapping screenshots, both sent before either has saved: four ops, every order.
  const a = weekScoreOps("Katie", "2026-11-18", 100, "111");
  const b = weekScoreOps("Katie", "2026-11-18", 100, "111");
  const orders = permutations([a.push, a.set, b.push, b.set]);
  const counts = orders.map((order) => {
    const doc = fresh();
    for (const op of order) apply(doc, op);
    return weekEntries(doc, "2026-11-18");
  });
  check("same score twice, any order: one entry", counts.every((e) => e.length === 1 && e[0].score === 100), `${orders.length} orders`);
}

{
  // Two different values (a rescan and a /culvert gpq at once): still one entry, holding one of the two.
  const a = weekScoreOps("Katie", "2026-11-18", 100);
  const b = weekScoreOps("Katie", "2026-11-18", 200);
  const ok = permutations([a.push, a.set, b.push, b.set]).every((order) => {
    const doc = fresh();
    for (const op of order) apply(doc, op);
    const entries = weekEntries(doc, "2026-11-18");
    return entries.length === 1 && [100, 200].includes(entries[0].score);
  });
  check("different scores at once: one entry, one of the two values", ok);
}

{
  // A single write in its own order (push, then set) leaves the last value written.
  const doc = fresh();
  for (const score of [100, 200, 150]) {
    const { push, set } = weekScoreOps("Katie", "2026-11-18", score);
    if (!apply(doc, push)) apply(doc, set);
  }
  eq("sequential writes keep the last value", weekEntries(doc, "2026-11-18").map((s) => s.score), [150]);
  eq("other weeks are untouched", weekEntries(doc, "2026-11-11").map((s) => s.score), [50]);
}

{
  const doc = fresh();
  const { push, set } = weekScoreOps("Nobody", "2026-11-18", 100);
  check("an unknown character matches neither write", !apply(doc, push) && !apply(doc, set));
  const other = weekScoreOps("Katie", "2026-11-18", 100, "222");
  check("the owner id narrows the write", !apply(doc, other.push) && !apply(doc, other.set));
}

{
  // The real update, cast by Mongoose: a push the filter guards, carrying the _id every score has.
  const { push } = weekScoreOps("Katie", "2026-11-18", 100, "111");
  const query = culvertSchema.updateOne(push.filter, push.update, { arrayFilters: push.arrayFilters });
  const cast = query._castUpdate(query._update);
  const pushed = cast.$push?.["characters.$[c].scores"];
  check("the cast push is a plain $push, not $addToSet", Boolean(pushed) && !cast.$addToSet);
  check("the cast score keeps its _id", Boolean(pushed?._id));
  eq("the push only matches a character without that week", query.getFilter().characters.$elemMatch["scores.date"], { $ne: "2026-11-18" });
}

// ⎯⎯ Week keys ⎯⎯ //

// 2026-11-25 is a Wednesday. Until Thursday 00:00 UTC the open week is still keyed 2026-11-18.
eq("reset on Wednesday 23:59 UTC", getResetDates("2026-11-25T23:59:59Z").reset, "2026-11-18");
eq("reset on Thursday 00:00 UTC", getResetDates("2026-11-26T00:00:00Z").reset, "2026-11-25");
eq("last reset on Thursday 00:00 UTC", getResetDates("2026-11-26T00:00:00Z").lastReset, "2026-11-18");
eq("next reset from a Saturday", getResetDates("2026-11-28T12:00:00Z").nextReset.toISOString(), "2026-12-03T00:00:00.000Z");
eq("this week is valid on Wednesday 23:59", validWeek("2026-11-18", "2026-11-25T23:59:59Z"), { valid: true });
eq("next week is still to come on Wednesday 23:59", validWeek("2026-11-25", "2026-11-25T23:59:59Z"), { valid: false, reason: "future" });
eq("it opens at Thursday 00:00", validWeek("2026-11-25", "2026-11-26T00:00:00Z"), { valid: true });
eq("a Thursday is refused", validWeek("2026-11-26", "2026-12-10T00:00:00Z"), { valid: false, reason: "weekday" });
eq("a far future week is refused", validWeek("2027-06-02", "2026-11-28T00:00:00Z"), { valid: false, reason: "future" });
eq("an old week is fine", validWeek("2024-01-03", "2026-11-28T00:00:00Z"), { valid: true });
eq("a date that does not exist", validWeek("2026-02-31"), { valid: false, reason: "format" });
eq("not a date", validWeek("last_week"), { valid: false, reason: "format" });

// The bot's dayjs locale stays Sunday-first: reading the reset dates no longer changes it.
{
  const dayjs = require("dayjs");
  getResetDates();
  eq("startOf week is untouched", dayjs("2026-11-26T12:00:00").startOf("week").day(), 0);
}

// ⎯⎯ Finalize counts ⎯⎯ //

{
  const characters = [
    { name: "Katie", memberSince: "Jan 01, 2025", scores: [{ date: "2026-11-18", score: 100 }] },
    { name: "Zero", memberSince: "Jan 01, 2025", scores: [{ date: "2026-11-18", score: 0 }] },
    { name: "Missed", memberSince: "Jan 01, 2025", scores: [] },
    { name: "Newcomer", memberSince: "Nov 23, 2026", scores: [] },
    { name: "", memberSince: "Jan 01, 2025", scores: [] },
  ];
  const last = planFinalize(characters, "2026-11-18", "2026-11-25");
  eq("a later joiner is not missing", last.missed, ["Missed"]);
  eq("a later joiner is not in the total", last.total, 3);
  eq("submitted counts real scores only", last.submitted, 2);
  eq("the snapshot is sorted high to low", last.scores, [{ name: "Katie", score: 100 }, { name: "Zero", score: 0 }]);

  const scored = planFinalize(
    [{ name: "Early", memberSince: "Nov 23, 2026", scores: [{ date: "2026-11-18", score: 9 }] }],
    "2026-11-18",
    "2026-11-25"
  );
  eq("a later joiner who has a score still counts", [scored.submitted, scored.total], [1, 1]);

  const current = planFinalize(characters, "2026-11-25", "2026-11-25");
  eq("this week waits on everyone linked", current.missed, ["Katie", "Zero", "Missed", "Newcomer"]);
}

// ⎯⎯ Roster dumps keep the newest ⎯⎯ //

{
  const dump = (at) => `saku_culvert_2026-11-18_${at}.json`;
  const names = [...Array.from({ length: 12 }, (_, i) => dump(1000 + i)), "notes.txt", "saku_culvert_backup.json", "other_1.json"];
  eq("only the oldest dumps past the newest ten are pruned", dumpsToPrune(names), [dump(1001), dump(1000)]);
  eq("ten or fewer: nothing pruned", dumpsToPrune(names.slice(0, ROSTER_DUMPS_KEPT)), []);
  eq("newest is by the time in the name, not the listing order", dumpsToPrune([dump(3), dump(1), dump(2)], 2), [dump(1)]);

  const fs = require("node:fs");
  const os = require("node:os");
  const path = require("node:path");
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "saku-dumps-"));
  for (let i = 0; i < 11; i++) fs.writeFileSync(path.join(dir, dump(1000 + i)), "[]");
  fs.writeFileSync(path.join(dir, "keep-me.json"), "{}");
  fs.mkdirSync(path.join(dir, dump(5000)));
  const written = writeRosterDump(dir, "2026-11-25", [{ _id: "111" }]);
  const left = fs.readdirSync(dir);
  const files = left.filter((n) => n.startsWith("saku_culvert_") && fs.statSync(path.join(dir, n)).isFile());
  check("a write leaves ten dumps", files.length === 10, left.join(", "));
  check("a folder with a dump's name is neither counted nor removed", fs.statSync(path.join(dir, dump(5000))).isDirectory());
  check("the new dump is kept", left.includes(written));
  check("other files in the folder are untouched", left.includes("keep-me.json"));
  fs.rmSync(dir, { recursive: true, force: true });
}

// ⎯⎯ Join dates ⎯⎯ //

eq("an ISO join date is stored like the bot stores it", memberSinceFrom("2023-04-28"), { date: "Apr 28, 2023" });
eq("the stored form reads back the same", memberSinceFrom("Apr 28, 2023"), { date: "Apr 28, 2023" });
eq("no join date", memberSinceFrom(""), { reason: "invalid" });
eq("before the game", memberSinceFrom("2004-01-01"), { reason: "tooEarly" });

// ⎯⎯ Rename reaches everything holding the name ⎯⎯ //

(async () => {
  const calls = [];
  const record = (model, method) => {
    const original = model[method];
    model[method] = async (filter, update, options) => {
      calls.push({ model: model.modelName, method, filter, update, options });
      return { modifiedCount: method === "updateMany" && model === weekSchema ? 3 : 1 };
    };
    return () => (model[method] = original);
  };
  const restore = [
    record(culvertSchema, "updateOne"),
    record(culvertSchema, "updateMany"),
    record(exceptionSchema, "updateMany"),
    record(weekSchema, "updateMany"),
  ];

  const { weeks } = await renameCharacter("Katie", "KatieTwo");
  restore.forEach((undo) => undo());

  const touched = (model, path) => calls.find((c) => c.model === model && Object.keys(c.update.$set ?? {}).includes(path));
  const old = (value) => value?.$regex === "^Katie$" && value?.$options === "i";

  check("the character is renamed", old(touched("culvert", "characters.$.name")?.filter["characters.name"]));
  check("its exceptions follow", old(touched("exceptions", "name")?.filter.name));
  check("a group main follows", old(touched("culvert", "group.main")?.filter["group.main"]));
  check("a group's scores_to follows", old(touched("culvert", "group.scoresTo")?.filter["group.scoresTo"]));
  check("a group member follows", old(touched("culvert", "group.characters.$")?.filter["group.characters"]));
  const week = touched("weeks", "scores.$[entry].name");
  check("finalized week snapshots follow", old(week?.filter["scores.name"]) && old(week?.options?.arrayFilters?.[0]?.["entry.name"]));
  check("every write sets the new name", calls.every((c) => Object.values(c.update.$set).every((v) => v === "KatieTwo")));
  eq("it reports how many weeks changed", weeks, 3);

  // ⎯⎯ Cleaning up rows already duplicated ⎯⎯ //

  const docs = [
    {
      _id: "111",
      characters: [
        {
          name: "Katie",
          scores: [
            { _id: "a", date: "2026-11-18", score: 100 },
            { _id: "b", date: "2026-11-18", score: 100 },
            { _id: "c", date: "2026-11-11", score: 90 },
            { _id: "d", date: "2026-11-04", score: 80 },
            { _id: "e", date: "2026-11-04", score: 85 },
          ],
        },
      ],
    },
  ];
  const plan = planDedupe(docs);
  eq("equal copies: keep the first, remove the rest", plan.same.map((r) => [r.week, r.remove]), [["2026-11-18", ["b"]]]);
  eq("differing copies are only listed", plan.differing.map((r) => [r.week, r.scores]), [["2026-11-04", [80, 85]]]);
  const cleaned = [{ ...docs[0], characters: [{ ...docs[0].characters[0], scores: docs[0].characters[0].scores.filter((s) => s._id !== "b") }] }];
  eq("a second run finds nothing more to remove", planDedupe(cleaned).same, []);

  // An id-less copy would make the pull `_id: {$in: [null]}`, which takes every id-less score the
  // character has, other weeks included.
  const legacy = planDedupe([
    {
      _id: "111",
      characters: [
        {
          name: "Katie",
          scores: [
            { date: "2026-11-18", score: 100 },
            { _id: "b", date: "2026-11-18", score: 100 },
            { date: "2026-11-11", score: 90 },
            { date: "2026-11-11", score: 90 },
            { date: "2026-11-04", score: 80 },
          ],
        },
      ],
    },
  ]);
  check("never plans to remove a copy with no id", legacy.same.every((r) => r.remove.every((id) => id != null)));
  eq("an id-less copy is kept and the id'd one removed", legacy.same.map((r) => [r.week, r.remove]), [["2026-11-18", ["b"]]]);
  eq("two id-less copies go to the by-hand list", legacy.differing.map((r) => [r.week, r.reason]), [["2026-11-11", "copies have no id"]]);

  console.log(failures === 0 ? "\nall passed" : `\n${failures} failed`);
  process.exit(failures === 0 ? 0 : 1);
})();

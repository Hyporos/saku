const { planConvert, convertMember } = require("../scripts/summariesToNotes.js");

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
// The one-time script that turns the old chat summaries into notes: the list it prints, that a public
// summary becomes public notes and a private one private notes, that a failed extraction clears
// nothing, and that a second run lists nothing. No database and no model.
//
// Run: node tests/summariesToNotes.js

let failed = 0;
const check = (name, ok, detail = "") => {
  console.log(`${ok ? "pass" : "FAIL"}  ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failed++;
};

const WRITTEN = new Date("2026-11-20T09:00:00Z");
const docs = [
  { _id: "111", summary: "mains a hero, loves cats", privateSummary: "saving for a ring", updatedAt: WRITTEN },
  { _id: "222", summary: "", privateSummary: "", updatedAt: WRITTEN },
  { _id: "333", summary: "plays bishop", updatedAt: WRITTEN },
];

(async () => {
  const plan = planConvert(docs);
  check("dry run lists only members with a summary", plan.map((r) => r.memberId).join() === "111,333", JSON.stringify(plan));
  check("the list is lengths only", plan[0].summaryLength === 24 && plan[0].privateSummaryLength === 17 && !JSON.stringify(plan).includes("cats"));

  const inserted = [];
  const cleared = [];
  const deps = {
    extract: async (text) => (text.includes("ring") ? [{ text: "Saving up for a ring", topic: "ring", keywords: ["ring"], kind: "plans" }] : [{ text: "Mains a Hero", topic: "hero", keywords: ["hero"], kind: "play" }]),
    insertMany: async (list) => inserted.push(...list),
    clear: async (filter, update) => {
      cleared.push({ filter, update });
      return { modifiedCount: 1 };
    },
  };
  const result = await convertMember(docs[0], deps);
  const ring = inserted.find((n) => n.text.includes("ring"));
  const hero = inserted.find((n) => n.text.includes("Hero"));
  check("apply writes private notes from the private summary", ring?.private === true && ring.userId === "111");
  check("and public notes from the public summary", hero?.private === false && hero.userId === "111");
  check("notes keep the summary's age", +hero.confirmedAt === +WRITTEN && +hero.touchedAt === +WRITTEN);
  check("both summary fields are cleared", cleared.length === 1 && cleared[0].update.$set.summary === "" && cleared[0].update.$set.privateSummary === "" && result.notes === 2);
  check("the clear only matches the summaries it read", cleared[0].filter.summary === docs[0].summary && cleared[0].filter.privateSummary === docs[0].privateSummary);

  inserted.length = 0;
  cleared.length = 0;
  const failing = { ...deps, extract: async () => null };
  const skipped = await convertMember(docs[2], failing);
  check("a failed extraction writes and clears nothing", inserted.length === 0 && cleared.length === 0 && skipped.skipped === true);

  check("a second run lists nothing", planConvert([{ _id: "111", summary: "", privateSummary: "" }]).length === 0);

  inserted.length = 0;
  cleared.length = 0;
  const empty = { ...deps, extract: async () => [] };
  const emptied = await convertMember(docs[2], empty);
  check("a summary that yields no notes is kept", inserted.length === 0 && cleared.length === 0 && emptied.skipped === true);

  const { readNotes } = require("../scripts/summariesToNotes.js");
  const many = JSON.stringify({ add: Array.from({ length: 12 }, (_, i) => ({ text: `Fact number ${i}`, topic: "x", keywords: ["x"], kind: "likes" })) });
  check("a long summary keeps all its notes, not five", readNotes(many)?.length === 12, String(readNotes(many)?.length));

  console.log(failed ? `${failed} failed` : "all passed");
  process.exit(failed ? 1 : 0);
})();

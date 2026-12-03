const path = require("node:path");

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
// Saku's per-person chat memory. Two turns from one person can be saving at once, so the slower save
// must never write over the faster one, and trimming the window never costs a model request. Mongo is
// an in-memory stand-in for the operators saveTurn uses, and the model is a stub that counts calls.
//
// Run: node tests/chatMemory.js

const docs = new Map();
const tick = () => new Promise((resolve) => setImmediate(resolve));

const applyPush = (doc, push) => {
  for (const [field, spec] of Object.entries(push)) {
    const list = [...(doc[field] ?? []), ...spec.$each];
    doc[field] = spec.$slice ? list.slice(spec.$slice) : list;
  }
};
const matches = (doc, filter) =>
  Object.entries(filter).every(([field, want]) => {
    if (field === "_id") return doc._id === want;
    if (want && typeof want === "object" && "$size" in want) return (doc[field] ?? []).length === want.$size;
    return (doc[field] ?? null) === want;
  });

const fakeChats = {
  async findByIdAndUpdate(_id, update) {
    await tick();
    const doc = docs.get(_id) ?? { _id, summary: "", privateSummary: "", facts: [], privateFacts: [], messages: [] };
    applyPush(doc, update.$push);
    Object.assign(doc, update.$set);
    docs.set(_id, doc);
    return structuredClone(doc);
  },
  async updateOne(filter, update) {
    await tick();
    const doc = docs.get(filter._id);
    if (!doc || !matches(doc, filter)) return { matchedCount: 0 };
    Object.assign(doc, update.$set);
    if (update.$push) applyPush(doc, update.$push);
    return { matchedCount: 1 };
  },
};
const chatPath = require.resolve(path.join(__dirname, "../src/schemas/chatSchema.js"));
require.cache[chatPath] = { id: chatPath, filename: chatPath, loaded: true, exports: fakeChats };

// Any model request from a save is a regression: the summary fold is gone.
let folds = 0;
const model = require("../src/features/chat/model.js");
model.createMessage = async () => {
  folds++;
  return { model: "claude-opus-5-5", stop_reason: "end_turn", content: [{ type: "text", text: "notes" }], usage: {} };
};

const { MAX_HISTORY } = model;
const { saveTurn } = require("../src/features/chat/memory.js");

let failed = 0;
const check = (name, ok, detail = "") => {
  if (!ok) failed++;
  console.log(`${ok ? "pass" : "FAIL"}  ${name}${detail ? ` — ${detail}` : ""}`);
};

(async () => {
  // Past the window, so both saves have to trim.
  const seed = Array.from({ length: MAX_HISTORY + 9 }, (_, i) => ({ role: i % 2 ? "assistant" : "user", text: `old ${i}` }));
  docs.set("u1", { _id: "u1", summary: "", facts: ["1", "2"], messages: seed });

  await Promise.all([saveTurn("u1", "first question", "first answer", ["2", "3"]), saveTurn("u1", "second question", "second answer", ["4"])]);

  const doc = docs.get("u1");
  const texts = doc.messages.map((m) => m.text);
  check("both turns are kept when two saves overlap", texts.includes("first question") && texts.includes("second question"), texts.slice(-4).join(" | "));
  check("the window is trimmed back to MAX_HISTORY", doc.messages.length === MAX_HISTORY, String(doc.messages.length));
  check("window trims without a model request", folds === 0, String(folds));
  check("facts from both turns are kept, deduped", JSON.stringify(doc.facts) === JSON.stringify(["1", "2", "3", "4"]), JSON.stringify(doc.facts));

  await saveTurn("u2", "hello", "hi there", []);
  check("a first turn creates the document", docs.get("u2")?.messages.length === 2);

  await saveTurn("u3", "public question", "public answer", ["9"]);
  const u3 = docs.get("u3");
  check("a public turn's facts are stored as public", u3.facts.includes("9") && !u3.privateFacts.includes("9"));

  await saveTurn("u4", "private question", "private answer", ["5"], true);
  const u4 = docs.get("u4");
  check("a private turn is stored marked, its facts kept apart", u4.messages.every((m) => m.private) && u4.privateFacts.includes("5") && !u4.facts.includes("5"));

  console.log(failed ? `${failed} failed` : "all passed");
  process.exit(failed ? 1 : 0);
})();

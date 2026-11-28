const path = require("node:path");

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
// The request a chat turn sends, built by askSaku with every outside piece stood in for: Mongo is an
// in-memory map, the model is a stub that records each request and answers from a script, and the
// roster tools return fixed data. Nothing is sent anywhere.
//
// Run: node tests/chatRequest.js

const docs = new Map();
const tick = () => new Promise((resolve) => setImmediate(resolve));
const settle = async () => {
  for (let i = 0; i < 20; i++) await tick();
};

const query = (fn) => {
  const q = { lean: () => q, then: (resolve, reject) => Promise.resolve().then(fn).then(resolve, reject), catch: (reject) => q.then(undefined, reject) };
  return q;
};
const stub = (file, exports) => {
  const resolved = require.resolve(path.join(__dirname, "../src/schemas", file));
  require.cache[resolved] = { id: resolved, filename: resolved, loaded: true, exports };
};

const applyPush = (doc, push) => {
  for (const [field, spec] of Object.entries(push)) {
    const list = [...(doc[field] ?? []), ...spec.$each];
    doc[field] = spec.$slice ? list.slice(spec.$slice) : list;
  }
};
stub("chatSchema.js", {
  findById: (id) => query(() => (docs.has(id) ? structuredClone(docs.get(id)) : null)),
  findByIdAndUpdate: (id, update) =>
    query(() => {
      const doc = docs.get(id) ?? { _id: id, summary: "", privateSummary: "", facts: [], privateFacts: [], messages: [] };
      applyPush(doc, update.$push);
      Object.assign(doc, update.$set);
      docs.set(id, doc);
      return structuredClone(doc);
    }),
  updateOne: async (filter, update) => {
    const doc = docs.get(filter._id);
    if (doc) Object.assign(doc, update.$set);
    return { matchedCount: doc ? 1 : 0 };
  },
});
stub("culvertSchema.js", {
  findById: () => query(() => ({ characters: [] })),
  find: () => query(() => []),
  distinct: async () => [],
});
stub("usageSchema.js", { findById: () => query(() => null), updateOne: async () => ({}) });

// The model: each call takes the next scripted answer and records what it was sent.
const requests = [];
let script = [];
const model = require("../src/features/chat/model.js");
model.createMessage = async (params) => {
  requests.push(structuredClone(params));
  const next = script.shift() ?? { text: "ok" };
  const content = next.tool ? [{ type: "tool_use", id: `t${requests.length}`, name: next.tool, input: {} }] : [{ type: "text", text: next.text }];
  return { model: params.model, stop_reason: next.tool ? "tool_use" : "end_turn", content, usage: { input_tokens: 10, output_tokens: 5 } };
};
const roster = require("../src/features/chat/roster.js");
roster.runTool = async (name) => (name === "getWallOfShame" ? { lowParticipation: [{ name: "Quietleaf", missedWeeks: 4321 }] } : { error: "not stubbed" });

const { askSaku } = require("../src/features/chat/index.js");
const { loadHistory } = require("../src/features/chat/memory.js");

let failed = 0;
const check = (name, ok, detail = "") => {
  if (!ok) failed++;
  console.log(`${ok ? "pass" : "FAIL"}  ${name}${detail ? ` — ${detail}` : ""}`);
};
const quiet = async (fn) => {
  const log = console.log;
  const warn = console.warn;
  console.log = () => {};
  console.warn = () => {};
  try {
    return await fn();
  } finally {
    console.log = log;
    console.warn = warn;
  }
};
const lastRequest = () => JSON.stringify(requests[requests.length - 1]);

const BEE = "900000000000000101";

(async () => {
  // ⎯⎯ Private turns stay out of public replies ⎯⎯ //

  script = [{ tool: "getWallOfShame" }, { text: "The wall of shame: Quietleaf, 4321 missed weeks." }];
  await quiet(() => askSaku({ userId: BEE, username: "Bee", message: "pull up the slackers list for me", isBee: true, isPrivate: true }));
  await settle();
  check("a private turn is stored with its mark", docs.get(BEE)?.messages.every((m) => m.private === true), JSON.stringify(docs.get(BEE)?.messages));
  check("its tool-sourced facts are kept apart", docs.get(BEE)?.privateFacts.includes("4321") && !docs.get(BEE)?.facts.includes("4321"));

  script = [{ text: "Sure." }];
  await quiet(() => askSaku({ userId: BEE, username: "Bee", message: "say that list again", isBee: true, isPrivate: false }));
  const publicRequest = lastRequest();
  check("a public turn's request leaves out the private question", !publicRequest.includes("slackers list"));
  check("a public turn's request leaves out the private answer", !publicRequest.includes("Quietleaf") && !publicRequest.includes("4321"));
  await settle();

  const pub = await loadHistory(BEE, { isPrivate: false });
  check("a public turn gets no facts learned in private", !pub.facts.includes("4321"), JSON.stringify(pub.facts));
  check("a public turn still sees the public exchange", pub.history.some((m) => m.content.includes("say that list again")));

  script = [{ text: "Here it is again." }];
  await quiet(() => askSaku({ userId: BEE, username: "Bee", message: "and once more", isBee: true, isPrivate: true }));
  const privateRequest = lastRequest();
  check("a private turn still sees the member's own private turns", privateRequest.includes("Quietleaf"));
  const priv = await loadHistory(BEE, { isPrivate: true });
  check("a private turn gets the private facts too", priv.facts.includes("4321"));

  // Turns stored before the mark existed have no private field and count as public.
  docs.set("old", { _id: "old", summary: "likes bishops", facts: ["77"], messages: [{ role: "user", text: "old question" }, { role: "assistant", text: "old answer" }] });
  const old = await loadHistory("old", { isPrivate: false });
  check("old unmarked turns are treated as public", old.history.length === 2 && old.facts.includes("77") && old.summary === "likes bishops");

  console.log(failed ? `${failed} failed` : "all passed");
  process.exit(failed ? 1 : 0);
})();

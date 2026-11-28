const { parseArgs, planClear, clearWrite } = require("../scripts/clearOldChatMemory.js");

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
// The script that clears chat memory stored before private turns were marked (decision 9): what it
// lists, what it never lists, and that a second run lists nothing. The clear itself runs against an
// in-memory stand-in that applies the same filter and update. No database.
//
// Run: node tests/clearOldChatMemory.js

let failed = 0;
const check = (name, ok, detail = "") => {
  console.log(`${ok ? "pass" : "FAIL"}  ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failed++;
};

const NOW = new Date("2026-11-30T12:00:00Z");
const CUTOVER = new Date("2026-11-29T15:00:00Z");
const BEFORE = new Date("2026-11-20T09:00:00Z");
const AFTER = new Date("2026-11-29T18:00:00Z");

const seed = () => [
  // Old, unmarked: all of it is listed.
  { _id: "111", messages: [{ role: "user", text: "secret" }, { role: "assistant", text: "ok" }], facts: ["12", "34"], summary: "likes bossing", updatedAt: BEFORE },
  // Written to after the cutover, with unmarked turns that may be new and public: left whole.
  { _id: "222", messages: [{ role: "user", text: "hi" }, { role: "assistant", text: "yo" }, { role: "user", text: "p", private: true }], facts: ["5"], summary: "old and new", privateSummary: "x", updatedAt: AFTER },
  // Old but nothing to clear.
  { _id: "333", messages: [], facts: [], summary: "", updatedAt: BEFORE },
  // No date: cannot be shown older, so left.
  { _id: "444", messages: [{ role: "user", text: "?" }], facts: ["1"], summary: "s" },
  // Old, with a marked turn among the unmarked: only the unmarked are counted and removed.
  { _id: "555", messages: [{ role: "user", text: "a" }, { role: "user", text: "b", private: true }], facts: [], summary: "", updatedAt: BEFORE },
];

// ⎯⎯ The cutover argument ⎯⎯ //

check("refuses without --before", "error" in parseArgs([], NOW));
check("refuses --before with no value", "error" in parseArgs(["--before"], NOW));
check("refuses a date with no time", "error" in parseArgs(["--before", "2026-11-28"], NOW));
check("refuses a time with no zone", "error" in parseArgs(["--before", "2026-11-28T15:00:00"], NOW));
check("refuses a date in the future", /future/.test(parseArgs(["--before", "2026-12-01T00:00:00Z"], NOW).error ?? ""));
check("refuses a date that doesn't exist", "error" in parseArgs(["--before", "2026-13-40T15:00:00Z"], NOW));
const ok = parseArgs(["--before", "2026-11-29T10:00:00-05:00"], NOW);
check("takes an offset, dry run by default", ok.before?.toISOString() === CUTOVER.toISOString() && ok.apply === false, JSON.stringify(ok));
const eq = parseArgs(["--before=2026-11-29T15:00:00Z", "--apply"], NOW);
check("takes --before= and --apply", eq.before?.toISOString() === CUTOVER.toISOString() && eq.apply === true);

// ⎯⎯ The plan ⎯⎯ //

const docs = seed();
const { rows, kept, totals } = planClear(docs, CUTOVER);
const ids = rows.map((r) => r.memberId);
const first = rows.find((r) => r.memberId === "111");
check("old unmarked memory is listed with its counts", first?.messages === 2 && first.facts === 2 && first.summaryLength === "likes bossing".length, JSON.stringify(first));
check("memory written to after the cutover is never listed", !ids.includes("222"));
check("memory with no date is never listed", !ids.includes("444"));
check("memory with nothing old is not listed", !ids.includes("333"));
check("marked turns are never counted", rows.find((r) => r.memberId === "555")?.messages === 1);
check("the others are counted as left whole", kept === 2, String(kept));
check("totals add up", totals.members === 2 && totals.messages === 3 && totals.facts === 2 && totals.summaryLength === 13, JSON.stringify(totals));
check("the plan carries no text", !JSON.stringify(rows).match(/secret|bossing|"ok"/));

// ⎯⎯ The clear, against a stand-in that applies the same filter and update ⎯⎯ //

const apply = (store, memberId) => {
  const { filter, update } = clearWrite(memberId, CUTOVER);
  const doc = store.find((d) => d._id === filter._id && d.updatedAt && d.updatedAt < filter.updatedAt.$lt);
  if (!doc) return 0;
  Object.assign(doc, update.$set);
  const keepRule = update.$pull.messages.private.$ne;
  doc.messages = doc.messages.filter((m) => m.private === keepRule);
  return 1;
};

const store = seed();
const before222 = JSON.stringify(store[1]);
for (const r of rows) apply(store, r.memberId);
check("a cleared member keeps only marked turns", store[4].messages.length === 1 && store[4].messages[0].private === true);
check("and has no summary or facts left", store[0].summary === "" && store[0].facts.length === 0 && store[0].messages.length === 0);
check("its date is left alone, so the 30 day expiry still runs from it", store[0].updatedAt === BEFORE);
check("newer memory is untouched", JSON.stringify(store[1]) === before222);
check("a second run lists nothing", planClear(store, CUTOVER).rows.length === 0);

// A member who chats between the list and the write is skipped.
const raced = seed();
raced[0].updatedAt = AFTER;
check("memory written to since the list was made is skipped", apply(raced, "111") === 0 && raced[0].summary === "likes bossing");

console.log(failed ? `\n${failed} FAILED` : "\nall passed");
process.exit(failed ? 1 : 0);

const path = require("node:path");

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
// Chat's daily limits: a cap on each member's turns, a spend ceiling that pauses chat and tells the
// owner once, and one turn at a time per member. The usage document is an in-memory stand-in; the
// spend is what the ledger itself estimates from token counts.
//
// Run: node tests/chatLimits.js

let doc = null;
const notified = { value: false };
const resolved = require.resolve(path.join(__dirname, "../src/schemas/usageSchema.js"));
require.cache[resolved] = {
  id: resolved,
  filename: resolved,
  loaded: true,
  exports: {
    findById: () => ({ lean: async () => doc }),
    updateOne: async (filter, update) => {
      if (filter.pauseNotified) {
        if (notified.value) return { modifiedCount: 0 };
        notified.value = true;
        return { modifiedCount: 1 };
      }
      return { modifiedCount: 1 };
    },
  },
};

const { CHAT_DAILY_TURNS, CHAT_DAILY_USD } = require("../src/config/chat.js");
const { USERS } = require("../src/config/ids.js");
const usage = require("../src/features/chat/usage.js");
const { startTurn, overCeiling } = require("../src/features/chat/limits.js");
const model = require("../src/features/chat/model.js");
let backgroundCalls = 0;
model.client.messages.create = async () => {
  backgroundCalls++;
  return { content: [{ type: "text", text: "{}" }], usage: { input_tokens: 10, output_tokens: 1 } };
};
const { backgroundMessage } = require("../src/features/chat/background.js");

let failed = 0;
const check = (name, ok, detail = "") => {
  if (!ok) failed++;
  console.log(`${ok ? "pass" : "FAIL"}  ${name}${detail ? ` — ${detail}` : ""}`);
};

const sent = [];
// The DM never arrives: a turn that waited on it would hang here, and /chat would miss Discord's three seconds.
const client = { users: { send: (id, text) => (sent.push({ id, text }), new Promise(() => {})) } };
const MEMBER = "900000000000000201";

(async () => {
  doc = { requests: {}, tokens: {}, turns: { [MEMBER]: CHAT_DAILY_TURNS - 1 } };

  const first = await startTurn(MEMBER, client);
  check("a member under the cap may chat", typeof first.release === "function" && !first.notice);
  const second = await startTurn(MEMBER, client);
  check("a second turn while one runs is turned away", Boolean(second.notice) && !second.release, second.notice);
  first.release();

  usage.countMemberTurn(MEMBER);
  check("an answered turn counts towards the cap", usage.memberTurns(MEMBER) === CHAT_DAILY_TURNS);
  const capped = await startTurn(MEMBER, client);
  check("a member at the cap is turned away with a line", Boolean(capped.notice), capped.notice);
  const again = await startTurn(MEMBER, client);
  check("a refused turn does not leave the member stuck as busy", again.notice === capped.notice);

  check("under the ceiling overCeiling is false", (await overCeiling()) === false);
  const ran = await backgroundMessage({ messages: [{ role: "user", content: "hi" }] }, "note");
  check("background work runs under the ceiling", Boolean(ran) && backgroundCalls === 1);

  const owner = await startTurn(USERS.OWNER, client);
  check("the owner is exempt from the cap", typeof owner.release === "function");
  owner.release();

  // Enough input tokens to pass the ceiling, on a model missing from the price table: it is priced at
  // the dearest chain rate, 4 dollars per million, and must count.
  usage.countTokens("claude-unlisted-model", { input_tokens: Math.ceil(((CHAT_DAILY_USD + 1) / 4) * 1_000_000), output_tokens: 0 });
  const sentBefore = sent.length;
  check("overCeiling sends nothing", (await overCeiling()) === true && sent.length === sentBefore);
  const skipped = await backgroundMessage({ messages: [{ role: "user", content: "hi" }] }, "note");
  check("background work stops at the ceiling", skipped === null && backgroundCalls === 1);
  const other = "900000000000000202";
  const paused = await startTurn(other, client);
  check("past the spend ceiling chat pauses", Boolean(paused.notice) && paused.notice !== capped.notice, paused.notice);
  check("the owner is told once", sent.length === 1 && sent[0].id === USERS.OWNER, JSON.stringify(sent));
  await startTurn("900000000000000203", client);
  check("and not again on the next turn", sent.length === 1);
  const ownerPaused = await startTurn(USERS.OWNER, client);
  check("the owner can still chat while paused", typeof ownerPaused.release === "function");

  console.log(failed ? `${failed} failed` : "all passed");
  process.exit(failed ? 1 : 0);
})();

const path = require("node:path");

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
// Saku's cost ledger. Each model's request count and tokens must describe the same requests, or
// "which model costs the most" and the average per request are wrong on fallback days. Mongo is
// stubbed, so this needs no database.
//
// Run: node tests/chatUsage.js

const writes = [];
const resolved = require.resolve(path.join(__dirname, "../src/schemas/usageSchema.js"));
require.cache[resolved] = {
  id: resolved,
  filename: resolved,
  loaded: true,
  exports: {
    findById: () => ({ lean: async () => null }),
    updateOne: async (filter, update) => writes.push(update),
  },
};

const usage = require("../src/features/chat/usage.js");

let failed = 0;
const check = (name, ok, detail = "") => {
  if (!ok) failed++;
  console.log(`${ok ? "pass" : "FAIL"}  ${name}${detail ? ` — ${detail}` : ""}`);
};

const MTOK = { input_tokens: 1_000_000, output_tokens: 0, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 };

(async () => {
  await usage.loadUsage();
  usage.countTokens("claude-opus-5-5", MTOK);
  usage.countTokens("gemini-3.5-flash-lite", MTOK);
  usage.countTokens("gemini-3.5-flash-lite", MTOK);

  const rows = Object.fromEntries(usage.perModelUsage().map((r) => [r.model, r]));
  check("requests are counted under the model that served them", rows["gemini-3.5-flash-lite"]?.requests === 2 && rows["claude-opus-5-5"]?.requests === 1);
  check("each row is costed at its own model's rate", Math.abs(rows["claude-opus-5-5"].usd - 4) < 1e-9 && Math.abs(rows["gemini-3.5-flash-lite"].usd - 0.6) < 1e-9);
  check("the day's estimate is the sum of the rows", usage.estimatedCost().usd === 4.6 && usage.estimatedCost().unpriced.length === 0);
  check("the request count is written with the tokens", writes.some((w) => w.$inc?.["requests.gemini-3_5-flash-lite"] === 1));
  check("the module no longer exports a stale usage snapshot", !("usage" in usage));

  const sonnetRead = usage.modelCost("claude-sonnet-5-5", { prompt: 1_000_000, cached: 1_000_000, written: 0, output: 0 });
  check("Sonnet 5.5 cache reads cost 0.10 per million", Math.abs(sonnetRead - 0.1) < 1e-9, String(sonnetRead));

  console.log(failed ? `${failed} failed` : "all passed");
  process.exit(failed ? 1 : 0);
})();

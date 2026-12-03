const usageSchema = require("../../schemas/usageSchema.js");
const dayjs = require("dayjs");
const utc = require("dayjs/plugin/utc");
dayjs.extend(utc);
const { MODEL_CHAIN } = require("./model.js");
const { log } = require("../../lib/log.js");

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
// What every turn costs and what the day has spent so far. Nothing here knows how a turn is built,
// only how to price one, which is why it can sit apart from the loop that calls it.

// USD per 1,000,000 tokens, read off Anthropic's model pricing table on 2026-10-08. Correct them there,
// not from memory. `cached` is the cache-read rate and `written` the 5 minute cache-write rate (1.25x
// input). Thinking bills as output and the API folds it into output_tokens, so it lands in `out`. A
// model missing here costs nothing in the estimate rather than guessing, and gets flagged so the
// table can be filled in.
const PRICES = {
  "claude-opus-5-5": { in: 4.0, out: 20.0, cached: 0.2, written: 5.0 },
  "claude-sonnet-5-5": { in: 2.0, out: 10.0, cached: 0.2, written: 2.5 },
  "claude-haiku-4-5": { in: 1.0, out: 5.0, cached: 0.1, written: 1.25 },
  "claude-fable-5-1": { in: 10.0, out: 50.0, cached: 0.25, written: 12.5 },
};

const quotaDay = () => dayjs().tz("America/Los_Angeles").format("YYYY-MM-DD");
// Model ids contain dots, and a dot in a Mongo field path means "nest me", so flatten them first.
const usageKey = (model) => model.replace(/\./g, "_");

// One object, mutated in place, never reassigned — and that matters because it is exported.
//
// This was `let usage = null` with loadUsage doing `usage = { ... }`, which is fine inside one file
// and silently wrong across two. `module.exports` copies the VALUE at require time, so every consumer
// outside this module captured the null and kept it forever: loadUsage swapped this file's binding and
// nobody else's. `getUsage` read `usage.tokens` off that null and threw on every call. It only broke
// when the state moved out of index.js into its own file, because until then the reassignment and the
// reader were the same binding.
//
// `day` doubles as the "has this been loaded" flag that `usage` itself used to be.
const usage = { day: null, requests: {}, tokens: {} };

async function loadUsage() {
  const day = quotaDay();
  if (usage.day === day) return usage;
  const doc = await usageSchema.findById(day).lean().catch(() => null);
  usage.day = day;
  usage.requests = { ...(doc?.requests ?? {}) };
  usage.tokens = { ...(doc?.tokens ?? {}) };
  return usage;
}

const spentOn = (model) => usage.requests[usageKey(model)] ?? 0;

const saveUsage = (update) => usageSchema.updateOne({ _id: usage.day }, { ...update, $set: { ...update.$set, updatedAt: new Date() } }, { upsert: true }).catch((err) => log.error("CHAT", "usage write failed", err));

function countRequest(model) {
  if (!usage.day) return; // loadUsage hasn't run yet, so there's no day to count against
  const key = usageKey(model);
  usage.requests[key] = (usage.requests[key] ?? 0) + 1;
  saveUsage({ $inc: { [`requests.${key}`]: 1 } }); // fire and forget, a counter isn't worth the latency
}

// Anthropic reports three disjoint slices of the prompt: fresh input, cache writes and cache reads.
// `prompt` is their sum so the ledger keeps meaning "everything sent", and the two cache slices are
// subtracted back out when pricing rather than double counted.
function meter(u) {
  const cached = u.cache_read_input_tokens ?? 0;
  const written = u.cache_creation_input_tokens ?? 0;
  return { prompt: (u.input_tokens ?? 0) + cached + written, output: u.output_tokens ?? 0, cached, written };
}

// Called with the usage off every response, chat turns and summaries alike.
// Per-turn accounting, kept alongside the daily totals so a single reply can account for itself when
// someone asks. The sink is passed in rather than held in a module variable because turns interleave:
// two people talking at once would otherwise bill each other's tokens.
function countTurn(sink, model, u) {
  if (!sink || !u) return;
  const add = { requests: 1, ...meter(u) };
  // Kept per model as well as in total. A turn that fell over to a second model ran at very different
  // rates, and the totals alone can't say which one the money went to.
  const per = (sink.byModel[model] ??= { requests: 0, prompt: 0, output: 0, cached: 0, written: 0 });
  for (const [field, value] of Object.entries(add)) {
    sink[field] += value;
    per[field] += value;
  }
}

// Priced per model rather than per turn, so a turn that fell over is billed at each model's own rate.
function modelCost(model, t) {
  const price = PRICES[model];
  if (!price) return 0;
  const written = t.written ?? 0;
  const fresh = Math.max(0, t.prompt - t.cached - written);
  return (fresh * price.in + t.cached * price.cached + written * price.written + t.output * price.out) / 1_000_000;
}

const turnCost = (turn) => Object.entries(turn.byModel).reduce((sum, [model, t]) => sum + modelCost(model, t), 0);

function countTokens(model, u) {
  if (!usage.day || !u) return;
  const key = usageKey(model);
  const add = meter(u);
  const current = (usage.tokens[key] ??= { prompt: 0, output: 0, cached: 0, written: 0 });
  const inc = {};
  // Every field goes in every time, zeros included. A cached count of 0 is the single most useful
  // number here, and skipping it would leave the field absent and indistinguishable from never measured.
  for (const [field, value] of Object.entries(add)) {
    current[field] = (current[field] ?? 0) + value;
    inc[`tokens.${key}.${field}`] = value;
  }
  saveUsage({ $inc: inc });
}

// Sums the day's tokens against PRICES. Returns the models it couldn't price so a missing entry shows
// up as a gap to fix instead of quietly understating the bill.
function estimatedCost() {
  let usd = 0;
  const unpriced = [];
  for (const [key, t] of Object.entries(usage?.tokens ?? {})) {
    const model = MODEL_CHAIN.find((m) => usageKey(m) === key) ?? key.replace(/_/g, ".");
    if (!PRICES[model]) {
      unpriced.push(model);
      continue;
    }
    usd += modelCost(model, { prompt: t.prompt ?? 0, cached: t.cached ?? 0, written: t.written ?? 0, output: t.output ?? 0 });
  }
  return { usd: Math.round(usd * 10000) / 10000, unpriced };
}

module.exports = {
  usageKey,
  usage,
  loadUsage,
  spentOn,
  countRequest,
  countTurn,
  modelCost,
  turnCost,
  countTokens,
  estimatedCost,
};

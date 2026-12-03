const Anthropic = require("@anthropic-ai/sdk");

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
// Which models to try, in what order, with what effort, and the client that calls them.
// Split out so the cost ledger can price a request without importing the turn loop that runs it.

// Tried in order, dropping to the next whenever one is rate limited or overloaded. This is an outage
// chain, not a budget one: Saku runs ~15 requests a day, which is a few dollars a month even on Opus.
// SAKU_CHAT_MODEL jumps the queue for a session.
const MODEL_CHAIN = [...new Set([process.env.SAKU_CHAT_MODEL, "claude-opus-5-5", "claude-sonnet-5-5"].filter(Boolean))];
// Every round re-sends the entire prompt, so a turn's cost is roughly (rounds + 1) x the prompt. At
// two, a compound question ("how much would Etel need, and what class is the top scorer") answered
// the first half and gave up on the second. The last round also carries an answer-now instruction, so
// a model that would have asked for another doesn't cost a separate closeout request on top.
const MAX_TOOL_ROUNDS = 3;
const MAX_HISTORY = 30; // rolling window of stored turns (~15 exchanges); older turns fold into a summary
// Generous, because brevity is the prompt's job and thinking counts against max_tokens: a tight cap
// doesn't produce short replies, it produces replies that stop mid-word.
const MAX_OUTPUT_TOKENS = 4096;

// Thinking can't be turned off on Opus 5.5, so effort is the only dial. "low" keeps chat fast and is
// where Anthropic points chat workloads; SAKU_EFFORT raises it if answers get shallow.
const EFFORT = process.env.SAKU_EFFORT || "low";

// Refusals get re-run server-side on whichever model Anthropic routes that category to, inside the
// same call, instead of Saku answering with nothing.
const FALLBACK_BETA = "server-side-fallback-2026-07-01";

// Thinking makes a slow reply slower than Gemini's ever were, so the timeout is looser than it was;
// retries stay few so an overloaded model fails over instead of leaving someone staring at nothing.
// A key that isn't scoped to one workspace has to name the workspace it bills on every request.
const ai = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
  timeout: 60000,
  maxRetries: 2,
  defaultHeaders: process.env.ANTHROPIC_WORKSPACE_ID ? { "anthropic-workspace-id": process.env.ANTHROPIC_WORKSPACE_ID } : undefined,
});

// One request with everything every call site shares. Effort is passed for every model in the chain,
// all of which accept it.
const createMessage = (params) =>
  ai.beta.messages.create({ betas: [FALLBACK_BETA], fallbacks: "default", max_tokens: MAX_OUTPUT_TOKENS, output_config: { effort: EFFORT }, ...params });

// "claude-opus-5-5" -> "Claude Opus 5.5", so the model can name itself the way people would say it.
const modelName = (modelId) =>
  modelId
    .replace(/-(\d+)-(\d+)$/, " $1.$2")
    .replace(/-(\d+)$/, " $1")
    .split("-")
    .map((w) => w[0].toUpperCase() + w.slice(1))
    .join(" ");

const textOf = (message) =>
  (message?.content ?? [])
    .filter((b) => b.type === "text")
    .map((b) => b.text)
    .join("")
    .trim();

// A minute, because a 429 or 529 is a burst, and benching the best model for longer hands the rest of
// the conversation to a weaker one for no reason.
const MODEL_COOLDOWN_MS = 60 * 1000;

module.exports = {
  MODEL_CHAIN,
  MAX_TOOL_ROUNDS,
  MAX_HISTORY,
  MAX_OUTPUT_TOKENS,
  MODEL_COOLDOWN_MS,
  createMessage,
  modelName,
  textOf,
};

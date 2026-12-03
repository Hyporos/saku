const { client } = require("./model.js");
const { countTokens, tokensOf, modelCost } = require("./usage.js");
const { overCeiling } = require("./limits.js");
const { creditsOut } = require("../../lib/transient.js");
const { log } = require("../../lib/log.js");

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
// Requests made after a reply is sent (member notes, the channel summary). Always the cheapest model,
// never the chat chain and never Gemini: when the credits are out or the day's ceiling is reached the
// work is skipped, because nothing waits on it.

const BACKGROUND_MODEL = "claude-haiku-5-5";

const backgroundAllowed = async () => !creditsOut() && !(await overCeiling());

// Returns the response, or null when skipped or failed. sink is the turn that caused the request,
// whose 💳 card shows the background share next to the reply's own cost.
async function backgroundMessage(params, kind, sink = null) {
  if (!(await module.exports.backgroundAllowed())) return null;
  try {
    const result = await client.messages.create({ model: BACKGROUND_MODEL, max_tokens: 1500, ...params });
    countTokens(BACKGROUND_MODEL, result.usage, kind);
    if (sink && result.usage) sink.background = (sink.background ?? 0) + modelCost(BACKGROUND_MODEL, tokensOf(result.usage));
    return result;
  } catch (err) {
    log.warn("CHAT", `Saku background ${kind} request failed`, err);
    return null;
  }
}

module.exports = { BACKGROUND_MODEL, backgroundAllowed, backgroundMessage };

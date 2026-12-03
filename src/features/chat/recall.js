const { createMessage, withModelChain, textOf, servedBy } = require("./model.js");
const { modelCost, turnCost, countTokens } = require("./usage.js");

// ⎯⎯ Turn recall, for the ❓ and 💳 reactions ⎯⎯ //

// What each public reply was built from, keyed by the Discord message id, so reacting to it can show
// the working or the bill. In memory and capped: these are answered within minutes of the reply or
// not at all, and none of it is worth a collection of its own.
const TURN_MEMORY_MAX = 300;
const turnMemory = new Map();

function rememberTurn(messageId, record) {
  turnMemory.set(messageId, record);
  while (turnMemory.size > TURN_MEMORY_MAX) turnMemory.delete(turnMemory.keys().next().value);
}

const recallTurn = (messageId) => turnMemory.get(messageId) ?? null;

// The 💳 card. Everything here is measured, never estimated, apart from the cost, which is the same
// arithmetic the daily figure uses.
function formatTurnUsage(record) {
  const t = record.usage;
  const fresh = Math.max(0, t.prompt - t.cached - t.written);
  const pct = t.prompt ? Math.round((t.cached / t.prompt) * 100) : 0;
  const tools = record.tools.length ? record.tools.join(", ") : "none";

  // Split by model, dearest first. An escalated turn ran on two of them and the interesting part is
  // how much of the bill the corrective round accounts for.
  const perModel = Object.entries(t.byModel)
    .map(([model, m]) => ({ model, m, usd: modelCost(model, m) }))
    .sort((a, b) => b.usd - a.usd)
    .map(
      ({ model, m, usd }) =>
        ` ${model.replace(/^claude-/, "")} · ${m.requests} req, ${m.prompt.toLocaleString()} in / ${m.output.toLocaleString()} out, **$${usd.toFixed(6)}**`
    )
    .join("\n");

  return (
    `Requests: **${t.requests}**${t.rounds ? ` (${t.rounds} tool round${t.rounds === 1 ? "" : "s"})` : ""}\n` +
    `Tools: **${tools}**\n` +
    `Prompt tokens: **${t.prompt.toLocaleString()}** (${t.cached.toLocaleString()} cached, ${pct}%, ${t.written.toLocaleString()} written to cache, ${fresh.toLocaleString()} fresh)\n` +
    `Reply tokens: **${t.output.toLocaleString()}** (thinking included)\n` +
    `Cost: **$${turnCost(t).toFixed(6)}**\n${perModel}\n` +
    (t.background ? `Background (notes, channel summary): **$${t.background.toFixed(6)}**\n` : "") +
    `Took: **${(record.ms / 1000).toFixed(1)}s**`
  );
}

// The ❓ card. A fresh, cheap call that re-reads the same tool results and says what the answer stood
// on. Deliberately its own request rather than something the original turn pre-computes, since almost
// no reply is ever asked about.
async function explainTurn(record) {
  const evidence = record.toolData.length
    ? record.toolData.map((t) => `${t.tool}(${JSON.stringify(t.args)}) returned: ${t.result}`).join("\n\n")
    : "(no lookups were made, this was answered from the conversation and your own knowledge)";

  const prompt =
    `Someone asked to see the working behind one of your replies. Explain it plainly, in your normal voice, under 900 characters.\n\n` +
    `THEY ASKED: ${record.question}\n\nYOU ANSWERED: ${record.reply}\n\nWHAT YOU LOOKED UP:\n${evidence}\n\n` +
    `Cover, briefly: where each number or name in your answer came from, anything you inferred rather than looked up, ` +
    `and anything that could be wrong or out of date. If a lookup returned nothing and you leaned on general knowledge, say so outright. ` +
    `If the answer was solid, say that plainly rather than manufacturing doubt. Do not apologise, do not restate the whole answer, ` +
    `and never name a tool or a field: say "the roster" or "last week's scores", not getCharacter or lastCompletedWeekScore.`;

  const answer = await withModelChain(async (modelId) => {
    const result = await createMessage({ model: modelId, messages: [{ role: "user", content: prompt }] });
    countTokens(servedBy(result, modelId), result.usage);
    if (result.stop_reason === "refusal") return null;
    return textOf(result).slice(0, 1800) || undefined;
  }).catch(() => null);
  return answer?.value ?? null;
}

module.exports = { rememberTurn, recallTurn, formatTurnUsage, explainTurn };

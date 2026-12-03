const { MAX_HISTORY, createMessage, withModelChain, textOf, servedBy } = require("./model.js");
const { countTurn, countTokens } = require("./usage.js");
const chatSchema = require("../../schemas/chatSchema.js");

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
// Per-person conversation memory: the rolling window of turns, the summary older turns fold into, and the
// tool-sourced facts carried forward.

// ⎯⎯ Memory ⎯⎯ //

// Turns saved before the move to Claude carry role "model", so the role is mapped on the way out
// rather than rewritten in Mongo. History has to open on a user turn, and a turn whose partner never
// got saved is merged into its neighbour so the roles keep alternating.
function toMessages(stored) {
  const messages = [];
  for (const m of stored) {
    const role = m.role === "user" ? "user" : "assistant";
    if (!m.text || (!messages.length && role !== "user")) continue;
    const prev = messages[messages.length - 1];
    if (prev?.role === role) prev.content += `\n\n${m.text}`;
    else messages.push({ role, content: m.text });
  }
  return messages;
}

// A public turn (a mention, anything other people can read) is built only from public turns: what a
// member said in private /chat, and anything a bee-only lookup returned, stays out of it, and so do
// the private summary and the facts those turns produced. A private turn is the member's own and may
// see all of it. Turns stored before the mark existed carry none and count as public.
async function loadHistory(userId, { isPrivate = false } = {}) {
  const doc = await chatSchema.findById(userId).lean();
  // Sliced here, not just at write time: the document is allowed to hold a batch of un-folded overflow
  // past the window, and sending that too would trade the summariser's saving straight back for prompt
  // tokens on every turn.
  const window = (doc?.messages ?? []).slice(-MAX_HISTORY);
  const history = toMessages(isPrivate ? window : window.filter((m) => !m.private));
  const summary = isPrivate ? [doc?.summary, doc?.privateSummary].filter(Boolean).join(" ") : (doc?.summary ?? "");
  const facts = isPrivate ? [...(doc?.facts ?? []), ...(doc?.privateFacts ?? [])] : (doc?.facts ?? []);
  return { history, summary, facts };
}

const SUMMARY_CAP = 700;
// How many tool-sourced numbers to carry forward per person. A turn contributes a few dozen, so this
// covers roughly the same span as the conversation window the model is answering from.
const MAX_FACTS = 400;

// How many turns are allowed to pile up past the window before they get folded into the summary.
// Without this, a turn adds two messages and the trim dropped two, so once someone passed the window
// EVERY message they sent bought a second model request, forever. Eleven people were already there
// and the request never showed up in the per-turn accounting, so those turns were quietly costing
// about a third more than the 💳 card reported. Folding ten at a time makes that one request per five
// exchanges instead of one per message.
const SUMMARY_BATCH = 10;

// Turns that age out of the window used to be deleted outright, so anything a member told Saku was
// forgotten after a dozen exchanges. Now the dropped turns get folded into a running summary of
// durable facts instead. Costs one request per fold, which is why folds are batched.
async function summarize(previous, dropped, sink = null) {
  const transcript = dropped.map((m) => `${m.role === "user" ? "Them" : "You"}: ${m.text}`).join("\n").slice(0, 4000);
  const prompt =
    `Update your notes on this person for future conversations. Keep only durable facts: their characters and classes, what they're working towards, ` +
    `preferences, running jokes, how they like to be talked to. Drop anything transient, and drop specific scores and ranks since those go stale and you look them up anyway. ` +
    `Reply with the notes only, as short comma separated clauses, under ${SUMMARY_CAP} characters.\n\n` +
    `Existing notes: ${previous || "(none yet)"}\n\nOlder conversation that is about to be forgotten:\n${transcript}`;

  const folded = await withModelChain(async (modelId) => {
    const result = await createMessage({ model: modelId, messages: [{ role: "user", content: prompt }] });
    const served = servedBy(result, modelId);
    countTokens(served, result.usage);
    // Billed to the turn that triggered it. The record handed to onTurn holds this same object, so
    // a 💳 reaction minutes later reads the updated figure rather than the one the reply was sent
    // with: this request happens after the reply, but the turn is what paid for it.
    countTurn(sink, served, result.usage);
    if (result.stop_reason === "refusal") return null;
    return textOf(result).replace(/\s+/g, " ").slice(0, SUMMARY_CAP) || undefined;
  }).catch(() => null);
  return folded?.value ?? previous; // couldn't summarise, so keep what we had rather than losing it
}

// Hard ceiling on stored messages, past the fold point, so a fold that keeps losing its race (below)
// cannot let the document grow without bound.
const MAX_STORED = MAX_HISTORY + 2 * SUMMARY_BATCH;

// Runs un-awaited after the reply, so two turns from one person can be saving at once, and a fold
// awaits a model request for seconds. The turn itself is appended atomically, so neither can drop the
// other. The fold and the facts dedupe are then written only if nothing moved since this read; if a
// newer turn got in first, its own save does the fold instead.
//
// A private turn is stored with its mark and its facts go to privateFacts. Folding keeps the two
// apart too: public turns fold into the summary, private ones into the private summary, so a public
// reply never reads a note that came out of a private conversation.
async function saveTurn(userId, userText, modelText, turnFacts = [], sink = null, isPrivate = false) {
  const mark = isPrivate ? { private: true } : {};
  const doc = await chatSchema.findByIdAndUpdate(
    userId,
    {
      $push: {
        messages: { $each: [{ role: "user", text: userText, ...mark }, { role: "assistant", text: modelText, ...mark }], $slice: -MAX_STORED },
        // Both are pushed every time, one of them empty, so both arrays exist for the size checks below.
        facts: { $each: isPrivate ? [] : turnFacts },
        privateFacts: { $each: isPrivate ? turnFacts : [] },
      },
      $set: { updatedAt: new Date() },
    },
    { upsert: true, new: true, lean: true }
  );
  const messages = doc.messages ?? [];
  const stored = doc.facts ?? [];
  const storedPrivate = doc.privateFacts ?? [];

  // Only fold once a batch has built up. The overflow sits in the document meanwhile, so nothing is
  // lost while it waits, and loadHistory only ever hands the model the last MAX_HISTORY of it.
  const overflow = messages.length - MAX_HISTORY;
  const fold = overflow >= SUMMARY_BATCH;

  // Deduped, so a number that keeps coming up survives the trim instead of ageing out while the
  // conversation is still about it.
  const facts = [...new Set(stored)].slice(-MAX_FACTS);
  const privateFacts = [...new Set(storedPrivate)].slice(-MAX_FACTS);
  if (!fold && facts.length === stored.length && privateFacts.length === storedPrivate.length) return;

  const update = { $set: { facts, privateFacts } };
  if (fold) {
    const dropped = messages.slice(0, overflow);
    const publicDropped = dropped.filter((m) => !m.private);
    const privateDropped = dropped.filter((m) => m.private);
    if (publicDropped.length) update.$set.summary = await summarize(doc.summary ?? "", publicDropped, sink);
    if (privateDropped.length) update.$set.privateSummary = await summarize(doc.privateSummary ?? "", privateDropped, sink);
    update.$push = { messages: { $each: [], $slice: -MAX_HISTORY } };
  }
  await chatSchema.updateOne(
    {
      _id: userId,
      summary: doc.summary ?? null,
      privateSummary: doc.privateSummary ?? null,
      messages: { $size: messages.length },
      facts: { $size: stored.length },
      privateFacts: { $size: storedPrivate.length },
    },
    update
  );
}

module.exports = { loadHistory, saveTurn };

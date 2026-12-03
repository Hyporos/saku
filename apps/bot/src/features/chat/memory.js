const { MAX_HISTORY } = require("./model.js");
const chatSchema = require("../../schemas/chatSchema.js");

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
// Per-person conversation memory: the rolling window of turns and the tool-sourced facts carried
// forward. What a member told Saku beyond the window lives in their notes (notes.js).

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
// the facts those turns produced. A private turn is the member's own and may see all of it. Turns
// stored before the mark existed carry none and count as public.
async function loadHistory(userId, { isPrivate = false } = {}) {
  const doc = await chatSchema.findById(userId).lean();
  // Sliced here too: documents written before the window was trimmed on every save hold more.
  const window = (doc?.messages ?? []).slice(-MAX_HISTORY);
  const history = toMessages(isPrivate ? window : window.filter((m) => !m.private));
  const facts = isPrivate ? [...(doc?.facts ?? []), ...(doc?.privateFacts ?? [])] : (doc?.facts ?? []);
  return { history, facts };
}

// How many tool-sourced numbers to carry forward per person. A turn contributes a few dozen, so this
// covers roughly the same span as the conversation window the model is answering from.
const MAX_FACTS = 400;

// Runs un-awaited after the reply, so two turns from one person can be saving at once. The turn is
// appended and the window trimmed atomically, so neither can drop the other. The facts dedupe is then
// written only if nothing moved since this read; if a newer turn got in first, its own save does it.
// A private turn is stored with its mark and its facts go to privateFacts.
async function saveTurn(userId, userText, modelText, turnFacts = [], isPrivate = false) {
  const mark = isPrivate ? { private: true } : {};
  const doc = await chatSchema.findByIdAndUpdate(
    userId,
    {
      $push: {
        messages: { $each: [{ role: "user", text: userText, ...mark }, { role: "assistant", text: modelText, ...mark }], $slice: -MAX_HISTORY },
        // Both are pushed every time, one of them empty, so both arrays exist for the size checks below.
        facts: { $each: isPrivate ? [] : turnFacts },
        privateFacts: { $each: isPrivate ? turnFacts : [] },
      },
      $set: { updatedAt: new Date() },
    },
    { upsert: true, new: true, lean: true }
  );
  const stored = doc.facts ?? [];
  const storedPrivate = doc.privateFacts ?? [];

  // Deduped, so a number that keeps coming up survives the trim instead of ageing out while the
  // conversation is still about it.
  const facts = [...new Set(stored)].slice(-MAX_FACTS);
  const privateFacts = [...new Set(storedPrivate)].slice(-MAX_FACTS);
  if (facts.length === stored.length && privateFacts.length === storedPrivate.length) return;

  await chatSchema.updateOne({ _id: userId, facts: { $size: stored.length }, privateFacts: { $size: storedPrivate.length } }, { $set: { facts, privateFacts } });
}

module.exports = { loadHistory, saveTurn };

const noteSchema = require("../../schemas/noteSchema.js");
const background = require("./background.js");
const { log } = require("../../lib/log.js");

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
// Short notes about each member, so Saku is never meeting them for the first time but only brings
// up what fits the message. Written after a reply by the background model; picked for each message
// by plain word matching, with no model call. A member's notes are only ever loaded for that member,
// and private notes only for their private /chat.

const KINDS = ["who", "play", "style", "likes", "plans", "events"];
const CARD_KINDS = ["who", "play"];
// How they like to be talked to (a nickname, short answers, no emotes) holds for every message, not
// just the ones that happen to share its words, so these ride along like the card.
const STYLE_KIND = "style";
const MAX_STYLE = 3;
const FADING_KINDS = ["plans", "events"];
const FADE_DAYS = 90;
const MAX_PICKED = 6;
const MAX_CARD = 3;
const MAX_SEARCH = 10;
const MAX_TEXT = 140;
// What the writer sees of a member's notes, best matching first, and what one member may hold.
const MAX_SHOWN = 40;
const MAX_NOTES = 150;
const MAX_ADDS = 5;
const DAY_MS = 24 * 60 * 60 * 1000;

const STOPWORDS = new Set(
  (
    "the and for you your are was were what how with that this have has had just any but not can its it's about from they them " +
    "get got all out too now did does who why when where will would should could i'm im lol lmao yeah yes okay like really very much " +
    "more some then than there their been being into also best good tips hello hey thanks thank know think want need make " +
    "saku one two going gonna wanna still even here him her his she our ours mine myself well"
  ).split(" ")
);

// ⎯⎯ Matching ⎯⎯ //

const stem = (w) => (w.length > 3 && w.endsWith("s") && !w.endsWith("ss") ? w.slice(0, -1) : w);

function wordsOf(text) {
  const words = new Set();
  for (const raw of String(text ?? "").toLowerCase().split(/[^\p{L}\p{N}']+/u)) {
    const w = raw.replace(/^'+|'+$/g, "");
    if (w.length >= 3 && !STOPWORDS.has(w)) words.add(stem(w));
  }
  return words;
}

const overlap = (a, words) => [...a].filter((w) => words.has(w)).length;

// Keywords and topic count double, the note's own words once; a note confirmed lately edges ahead.
function scoreNote(note, words, now = new Date()) {
  const keywords = wordsOf((note.keywords ?? []).join(" "));
  const raw = 2 * overlap(keywords, words) + 2 * overlap(wordsOf(note.topic), words) + overlap(wordsOf(note.text), words);
  if (!raw) return 0;
  const age = (now - new Date(note.confirmedAt ?? 0)) / DAY_MS;
  return raw + 0.5 * Math.max(0, 1 - age / FADE_DAYS);
}

const isFaded = (note, now = new Date()) => FADING_KINDS.includes(note.kind) && now - new Date(note.confirmedAt ?? 0) > FADE_DAYS * DAY_MS;

const byConfirmed = (a, b) => new Date(b.confirmedAt ?? 0) - new Date(a.confirmedAt ?? 0);

// A public turn reads public notes only; a private /chat reads both.
const visible = (userId, isPrivate) => (isPrivate ? { userId } : { userId, private: { $ne: true } });

const loadNotes = (userId, isPrivate) => noteSchema.find(visible(userId, isPrivate)).lean();

async function pickNotes(userId, text, { isPrivate = false } = {}) {
  const now = new Date();
  const live = (await loadNotes(userId, isPrivate)).filter((n) => !isFaded(n, now));
  const card = live.filter((n) => CARD_KINDS.includes(n.kind)).sort(byConfirmed).slice(0, MAX_CARD);
  const style = live.filter((n) => n.kind === STYLE_KIND).sort(byConfirmed).slice(0, MAX_STYLE);
  const inCard = new Set([...card, ...style]);
  const words = wordsOf(text);
  const relevant = live
    .filter((n) => !inCard.has(n))
    .map((n) => ({ n, score: scoreNote(n, words, now) }))
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, MAX_PICKED)
    .map((s) => s.n);
  return { style, card, relevant };
}

// For the recall_notes tool: faded notes included, since the member is asking about the past.
async function searchNotes(userId, query, { isPrivate = false } = {}) {
  const words = wordsOf(query);
  return (await loadNotes(userId, isPrivate))
    .map((n) => ({ n, score: scoreNote(n, words) }))
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, MAX_SEARCH)
    .map((s) => s.n);
}

const touchNotes = (userId) => noteSchema.updateMany({ userId }, { $set: { touchedAt: new Date() } });

function notesBlock({ style = [], card, relevant }) {
  if (!style.length && !card.length && !relevant.length) return "";
  const lines = [];
  if (style.length) lines.push(`HOW THEY LIKE TO BE TALKED TO (they asked for this; keep doing it): ${style.map((n) => n.text).join("; ")}`);
  if (card.length) lines.push(`WHO THEY ARE (from earlier chats): ${card.map((n) => n.text).join("; ")}`);
  if (relevant.length) {
    lines.push(
      "THINGS THEY'VE TOLD YOU BEFORE (use one only if it fits what they're saying now; never say you remember it or when they said it; if one seems out of date, ask):",
      ...relevant.map((n) => `- ${n.text}`)
    );
  }
  return lines.join("\n");
}

// ⎯⎯ Writing ⎯⎯ //

const EMOTE = /<a?:\w+:\d+>|:\w+:|[\p{Extended_Pictographic}‍️]/gu;
const worthNoting = (text) => String(text ?? "").replace(EMOTE, " ").split(/\s+/).filter(Boolean).length >= 3;

const WRITER_RULES =
  "You keep short notes about one member of a MapleStory guild's Discord, so their friend Saku (a chat bot) knows them next time. " +
  "Read their message and Saku's reply, then decide what to change in the notes. Rules:\n" +
  "- Only what the member said about themselves: who they are, what they play, how they want Saku to talk to them (kind style: a name or nickname to use, tone, length, emotes), likes and dislikes, plans and goals, things that happened to them. " +
  "Never what Saku said, what other people said, or facts Saku looked up (scores, ranks, levels change and are looked up fresh).\n" +
  "- One fact per note, one short sentence in the third person, at most 140 characters.\n" +
  "- If they say something that contradicts a note, drop that note and add the new one. If they repeat something a note already says, confirm it instead of adding.\n" +
  "- Most messages have nothing worth keeping. Then return three empty lists.\n" +
  'Answer with JSON only: {"add":[{"text":"...","topic":"one or two words","keywords":["3 to 6 lowercase words someone might use when it comes up"],"kind":"who|play|style|likes|plans|events"}],"confirm":[note numbers],"drop":[note numbers]}';

// maxAdds is per turn; the one-time summary conversion passes a larger number.
function parseChanges(text, { maxAdds = MAX_ADDS } = {}) {
  const json = String(text ?? "").match(/\{[\s\S]*\}/)?.[0];
  if (!json) return null;
  let parsed;
  try {
    parsed = JSON.parse(json);
  } catch {
    return null;
  }
  const { add = [], confirm = [], drop = [] } = parsed ?? {};
  if (![add, confirm, drop].every(Array.isArray)) return null;
  const numbers = (list) => list.filter((n) => Number.isInteger(n));
  const adds = add
    .filter((a) => a && typeof a.text === "string" && a.text.trim() && KINDS.includes(a.kind))
    .slice(0, maxAdds)
    .map((a) => ({
      text: a.text.trim().slice(0, MAX_TEXT),
      topic: typeof a.topic === "string" ? a.topic.slice(0, 40) : "",
      keywords: (Array.isArray(a.keywords) ? a.keywords : []).filter((k) => typeof k === "string").map((k) => k.toLowerCase().slice(0, 30)).slice(0, 8),
      kind: a.kind,
    }));
  return { adds, confirm: numbers(confirm), drop: numbers(drop) };
}

// Runs un-awaited after the reply. A private turn writes private notes and may see every note; a
// public one sees and changes only public notes. Anything that doesn't parse writes nothing.
async function writeNotes({ userId, userText, replyText, isPrivate = false, sink = null }) {
  try {
    await touchNotes(userId);
    if (!worthNoting(userText)) return;
    const words = wordsOf(`${userText} ${replyText}`);
    const all = await loadNotes(userId, isPrivate);
    const shown = all
      .map((n) => ({ n, score: scoreNote(n, words) }))
      .sort((a, b) => b.score - a.score || byConfirmed(a.n, b.n))
      .slice(0, MAX_SHOWN)
      .map((s) => s.n);
    const list = shown.length ? shown.map((n, i) => `${i + 1}. [${n.kind}] ${n.text}`).join("\n") : "(none yet)";
    const prompt = `${WRITER_RULES}\n\nCURRENT NOTES:\n${list}\n\nTHE MEMBER SAID:\n${String(userText).slice(0, 2000)}\n\nSAKU REPLIED:\n${String(replyText ?? "").slice(0, 1500)}`;

    const result = await background.backgroundMessage({ messages: [{ role: "user", content: prompt }] }, "note", sink);
    if (!result || result.stop_reason === "refusal") return;
    const changes = parseChanges((result.content ?? []).filter((b) => b.type === "text").map((b) => b.text).join(""));
    if (!changes) return;

    const idOf = (n) => shown[n - 1]?._id;
    const dropIds = changes.drop.map(idOf).filter(Boolean);
    const confirmIds = changes.confirm.map(idOf).filter((id) => id && !dropIds.includes(id));
    const now = new Date();
    if (dropIds.length) await noteSchema.deleteMany({ userId, _id: { $in: dropIds } });
    if (confirmIds.length) await noteSchema.updateMany({ userId, _id: { $in: confirmIds } }, { $set: { confirmedAt: now } });
    if (changes.adds.length) {
      await noteSchema.insertMany(changes.adds.map((a) => ({ ...a, userId, private: Boolean(isPrivate), createdAt: now, confirmedAt: now, touchedAt: now })));
    }

    // A member who chats a lot keeps their newest notes; the ones nobody has confirmed longest go.
    const kept = all.filter((n) => !dropIds.includes(n._id));
    const excess = kept.length + changes.adds.length - MAX_NOTES;
    if (excess > 0) {
      const oldest = kept.filter((n) => !confirmIds.includes(n._id)).sort(byConfirmed).slice(-excess).map((n) => n._id);
      await noteSchema.deleteMany({ userId, _id: { $in: oldest } });
    }
  } catch (err) {
    log.warn("CHAT", "Saku note writing failed", err);
  }
}

module.exports = { wordsOf, scoreNote, isFaded, pickNotes, searchNotes, touchNotes, notesBlock, writeNotes, parseChanges };

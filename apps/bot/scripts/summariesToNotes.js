require("dotenv").config();
const mongoose = require("mongoose");
const chatSchema = require("../src/schemas/chatSchema.js");
const noteSchema = require("../src/schemas/noteSchema.js");
const { backgroundMessage } = require("../src/features/chat/background.js");
const { parseChanges } = require("../src/features/chat/notes.js");

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
// Turns the old chat summaries into member notes, once, since replies no longer read the summary
// (decision 61). A public summary becomes public notes and a private summary private notes; then both
// summaries are cleared. Uses the background model (Haiku), counted in the day's spend.
//
// Reads only, unless you ask otherwise:
//   node scripts/summariesToNotes.js           list members with a summary, as lengths
//   node scripts/summariesToNotes.js --apply   turn them into notes and clear them
//
// Prints ids and counts, never what was said. Safe to run twice: a cleared summary is not listed, and a
// member whose summary could not be read into notes keeps it.

/**
 * @param {Array<{_id: string, summary?: string, privateSummary?: string}>} docs
 * @returns {Array<{memberId: string, summaryLength: number, privateSummaryLength: number}>}
 */
function planConvert(docs) {
  return (docs ?? [])
    .map((d) => ({ memberId: String(d._id), summaryLength: (d.summary ?? "").length, privateSummaryLength: (d.privateSummary ?? "").length }))
    .filter((r) => r.summaryLength || r.privateSummaryLength);
}

const EXTRACT_RULES =
  "Below are old notes a chat bot kept about one member of a MapleStory guild, as comma separated clauses. " +
  "Rewrite them as separate notes, one fact each, one short sentence in the third person, at most 140 characters. " +
  "Keep only things about the member themselves (who they are, what they play, how they like to be talked to (kind style), likes and dislikes, plans and goals, things that happened to them); drop scores and ranks. " +
  'Answer with JSON only: {"add":[{"text":"...","topic":"one or two words","keywords":["3 to 6 lowercase words"],"kind":"who|play|style|likes|plans|events"}]}';

// A 700 character summary holds a dozen or more facts, so the per-turn cap of five does not apply.
const MAX_FROM_SUMMARY = 40;
const readNotes = (text) => parseChanges(text, { maxAdds: MAX_FROM_SUMMARY })?.adds ?? null;

// The notes in one summary, or null when the model could not be asked or its answer could not be read.
async function extract(text) {
  const result = await backgroundMessage({ messages: [{ role: "user", content: `${EXTRACT_RULES}\n\nOLD NOTES:\n${text}` }], max_tokens: 4000 }, "note");
  if (!result || result.stop_reason === "refusal") return null;
  return readNotes((result.content ?? []).filter((b) => b.type === "text").map((b) => b.text).join(""));
}

// A missing field and an empty one both mean "no summary" to the clear's filter.
const sameAs = (value) => (value ? value : { $in: ["", null] });

/**
 * One member: both summaries into notes, then both cleared, only if every summary was read. The clear
 * matches only while the summaries are still the ones read, so nothing written meanwhile is lost.
 *
 * @returns {Promise<{notes: number}|{skipped: true}>}
 */
async function convertMember(doc, { extract: read, insertMany, clear }) {
  const parts = [
    { text: doc.summary ?? "", private: false },
    { text: doc.privateSummary ?? "", private: true },
  ].filter((p) => p.text);
  const at = doc.updatedAt ? new Date(doc.updatedAt) : new Date();
  const notes = [];
  for (const part of parts) {
    // Nothing usable out of a summary that had something in it is a failed read, not an empty one.
    const adds = await read(part.text);
    if (!adds?.length) return { skipped: true };
    notes.push(...adds.map((a) => ({ ...a, userId: String(doc._id), private: part.private, createdAt: at, confirmedAt: at, touchedAt: at })));
  }
  if (notes.length) await insertMany(notes);
  await clear({ _id: doc._id, summary: sameAs(doc.summary), privateSummary: sameAs(doc.privateSummary) }, { $set: { summary: "", privateSummary: "" } });
  return { notes: notes.length };
}

const line = (r) => `  ${r.memberId}  summary ${r.summaryLength} character(s), private summary ${r.privateSummaryLength} character(s)`;

async function main() {
  const apply = process.argv.includes("--apply");
  await mongoose.connect(process.env.MONGO_URI);
  const docs = await chatSchema.find({ $or: [{ summary: { $nin: ["", null] } }, { privateSummary: { $nin: ["", null] } }] }, { summary: 1, privateSummary: 1, updatedAt: 1 }).lean();
  const rows = planConvert(docs);
  console.log(`Members with an old summary${apply ? "" : " (would become notes with --apply)"}:`);
  for (const r of rows) console.log(line(r));
  console.log(`\n${rows.length} member(s).`);

  if (apply) {
    console.log("");
    const deps = { extract, insertMany: (list) => noteSchema.insertMany(list), clear: (filter, update) => chatSchema.updateOne(filter, update) };
    for (const doc of docs) {
      const result = await convertMember(doc, deps);
      console.log(`  ${doc._id}  ${result.skipped ? "skipped: could not read it into notes, summary kept" : `${result.notes} note(s), summary cleared`}`);
    }
  }
  await mongoose.disconnect();
}

if (require.main === module) {
  main().catch(async (error) => {
    console.error("Error - turning summaries into notes failed:", error);
    await mongoose.disconnect().catch(() => {});
    process.exit(1);
  });
}

module.exports = { planConvert, convertMember, readNotes };

require("dotenv").config();
const mongoose = require("mongoose");
const chatSchema = require("../src/schemas/chatSchema.js");

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
// Clears Saku chat memory stored before private turns were marked (decision 9), so an earlier private
// /chat can no longer reach a public reply through an unmarked turn, a fact or the summary.
//
// Turns, facts and the summary carry no date of their own; only the member's whole memory has one, the
// time it was last written (updatedAt). So the only memory that can be shown to be older than the mark
// is a member's memory not written to since: that member's unmarked turns, facts and summary are
// cleared. Memory written to since is left whole, because its old and new parts cannot be told apart.
//
// Reads only, unless you ask otherwise:
//   node scripts/clearOldChatMemory.js --before 2026-11-28T15:00:00Z           list what would be cleared
//   node scripts/clearOldChatMemory.js --before 2026-11-28T15:00:00Z --apply   clear it
//
// --before is when the bot with decision 9 went live, with its zone (Z or an offset such as -05:00).
// Prints counts and sizes only, never what was said. Safe to run twice: cleared memory is not listed.

const ISO_WITH_ZONE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/;

/**
 * The cutover from the command line, or why it cannot be used.
 *
 * @param {string[]} argv
 * @param {Date} [now]
 * @returns {{before: Date, apply: boolean}|{error: string}}
 */
function parseArgs(argv, now = new Date()) {
  const apply = argv.includes("--apply");
  const flag = argv.findIndex((a) => a === "--before" || a.startsWith("--before="));
  if (flag === -1) return { error: "--before is required: the time the bot with decision 9 went live, e.g. --before 2026-11-28T15:00:00Z" };
  const value = argv[flag].includes("=") ? argv[flag].slice("--before=".length) : argv[flag + 1];
  if (!value || !ISO_WITH_ZONE.test(value)) return { error: "--before must be an ISO date and time with its zone, e.g. 2026-11-28T15:00:00Z or 2026-11-28T10:00:00-05:00" };
  const before = new Date(value);
  if (Number.isNaN(before.getTime())) return { error: `--before ${value} is not a real date and time` };
  if (before > now) return { error: `--before ${value} is in the future` };
  return { before, apply };
}

/**
 * What would be cleared for each member, as counts and sizes. Only memory last written before the
 * cutover is listed; marked private turns are never counted (they hold no unmarked private text).
 *
 * @param {Array<{_id: string, messages?: Array<{private?: boolean}>, facts?: string[], summary?: string, updatedAt?: Date}>} docs
 * @param {Date} before
 * @returns {{rows: Array<{memberId: string, messages: number, facts: number, summaryLength: number}>, kept: number, totals: {members: number, messages: number, facts: number, summaryLength: number}}}
 *   kept: members whose memory was written to since the cutover, left whole.
 */
function planClear(docs, before) {
  const rows = [];
  let kept = 0;
  for (const doc of docs ?? []) {
    const written = doc.updatedAt ? new Date(doc.updatedAt) : null;
    if (!written || Number.isNaN(written.getTime()) || written >= before) {
      kept++;
      continue;
    }
    const row = {
      memberId: String(doc._id),
      messages: (doc.messages ?? []).filter((m) => m?.private !== true).length,
      facts: (doc.facts ?? []).length,
      summaryLength: (doc.summary ?? "").length,
    };
    if (row.messages || row.facts || row.summaryLength) rows.push(row);
  }
  const totals = rows.reduce(
    (sum, r) => ({ members: sum.members + 1, messages: sum.messages + r.messages, facts: sum.facts + r.facts, summaryLength: sum.summaryLength + r.summaryLength }),
    { members: 0, messages: 0, facts: 0, summaryLength: 0 }
  );
  return { rows, kept, totals };
}

/**
 * The write that clears one member's old memory. It matches only while that memory is still older
 * than the cutover, so a member who chats between the list and the write is skipped, not cleared.
 * updatedAt is left as it is, so the memory's 30 day expiry still runs from its last real message.
 */
const clearWrite = (memberId, before) => ({
  filter: { _id: memberId, updatedAt: { $lt: before } },
  update: { $set: { summary: "", facts: [] }, $pull: { messages: { private: { $ne: true } } } },
});

const line = (r) => `  ${r.memberId}  ${r.messages} message(s), ${r.facts} fact(s), summary ${r.summaryLength} character(s)`;

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.error) {
    console.error(`Error - ${args.error}`);
    process.exit(1);
  }
  const { before, apply } = args;
  await mongoose.connect(process.env.MONGO_URI);

  // The turns' marks only, never their text; the summary is read for its length and not printed.
  const docs = await chatSchema.find({}, { "messages.private": 1, facts: 1, summary: 1, updatedAt: 1 }).lean();
  const { rows, kept, totals } = planClear(docs, before);

  console.log(`Chat memory last written before ${before.toISOString()}${apply ? "" : " (would be cleared with --apply)"}:`);
  for (const r of rows) console.log(line(r));
  console.log(
    `\n${totals.members} member(s): ${totals.messages} message(s), ${totals.facts} fact(s), ${totals.summaryLength} summary character(s).`
  );
  console.log(`${kept} member(s) written to since then, left whole.`);

  if (apply) {
    console.log("");
    let cleared = 0;
    for (const r of rows) {
      const { filter, update } = clearWrite(r.memberId, before);
      const result = await chatSchema.updateOne(filter, update);
      const done = result.modifiedCount > 0;
      if (done) cleared++;
      console.log(`${line(r)}  ${done ? "cleared" : "skipped: written to since the list was made"}`);
    }
    console.log(`\nCleared ${cleared} of ${rows.length} member(s).`);
  }

  await mongoose.disconnect();
}

if (require.main === module) {
  main().catch(async (error) => {
    console.error("Error - clearing old chat memory failed:", error);
    await mongoose.disconnect().catch(() => {});
    process.exit(1);
  });
}

module.exports = { parseArgs, planClear, clearWrite };

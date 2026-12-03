const channelMemorySchema = require("../../schemas/channelMemorySchema.js");
const background = require("./background.js");
const { contextLine, cleanName } = require("./context.js");
const { CHANNELS } = require("../../config/ids.js");
const { log } = require("../../lib/log.js");

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
// A running summary of Saku's own channel, so it knows what the channel is on about beyond the last
// 30 messages, and a search further back in it. Saku's channel only: everything here is what anyone
// there can already read. Refreshed after Saku replies, at most every REFRESH_HOURS, in the background.

const REFRESH_HOURS = 6;
const PAGE = 100;
const MAX_READ = 300;
const MAX_SEARCH_READ = 500;
const MAX_MATCHES = 15;
const SUMMARY_CAP = 1200;
const MATCH_TEXT_CAP = 200;

const isSakuChannel = (channel) => Boolean(channel?.id) && channel.id === CHANNELS.SAKU_YAPS;

async function channelSummary(channel) {
  if (!isSakuChannel(channel)) return "";
  const doc = await channelMemorySchema.findById(channel.id).lean().catch(() => null);
  return doc?.summary ?? "";
}

const newer = (a, b) => BigInt(a) > BigInt(b);

// Newest first, page by page, until `until` (a message id) or `max` messages read. Other bots are left
// out; Saku's own replies stay, as in the channel log.
async function readBack(channel, max, until = null) {
  const selfId = channel.client?.user?.id;
  const read = [];
  let seen = 0;
  let before = null;
  let newestId = null;
  while (seen < max) {
    const page = await channel.messages.fetch(before ? { limit: PAGE, before } : { limit: PAGE });
    const list = [...page.values()];
    if (!list.length) break;
    newestId ??= list[0].id;
    seen += list.length;
    for (const m of list) {
      if (until && !newer(m.id, until)) return { messages: read, newestId };
      if (!m.author?.bot || m.author.id === selfId) read.push(m);
    }
    if (list.length < PAGE) break;
    before = list[list.length - 1].id;
  }
  return { messages: read, newestId };
}

const SUMMARY_RULES =
  "You keep a running summary of one Discord channel in a MapleStory guild's server, for the guild's chat bot Saku, who replies there. " +
  "Update the summary with the new messages. Describe the channel: what it is used for, what it has been talking about lately, running jokes, recurring topics, and who the regulars are by name. " +
  "Never profile one person (what they said, did or are like); that is not what this is for. Drop what has gone stale. " +
  `Write plain sentences, no headings, under ${SUMMARY_CAP} characters. Answer with the summary only.`;

const refreshing = new Set();
// After a failed refresh the next try waits, so a channel the model refuses or a fetch that keeps
// failing costs one attempt an hour, not one per reply.
const RETRY_MS = 60 * 60 * 1000;
const failedAt = new Map();
const forgetFailures = () => failedAt.clear();

// Runs un-awaited after a reply. Any failure keeps the old summary.
async function refreshChannel(channel, sink = null) {
  if (!isSakuChannel(channel) || !channel.messages?.fetch || refreshing.has(channel.id)) return;
  if (Date.now() - (failedAt.get(channel.id) ?? 0) < RETRY_MS) return;
  refreshing.add(channel.id);
  let done = false;
  try {
    const doc = await channelMemorySchema.findById(channel.id).lean();
    if (doc?.updatedAt && Date.now() - new Date(doc.updatedAt) < REFRESH_HOURS * 60 * 60 * 1000) return (done = true);
    // Checked before reading the channel, so paused background work costs no Discord calls either.
    if (!(await background.backgroundAllowed())) return (done = true);
    const { messages, newestId } = await readBack(channel, MAX_READ, doc?.lastMessageId ?? null);
    const lines = messages.reverse().map((m) => contextLine(m, null)).filter(Boolean);
    if (!lines.length) return (done = true);

    const prompt = `${SUMMARY_RULES}\n\nTHE SUMMARY SO FAR:\n${doc?.summary || "(none yet)"}\n\nNEW MESSAGES, OLDEST FIRST:\n${lines.join("\n").slice(-20000)}`;
    const result = await background.backgroundMessage({ messages: [{ role: "user", content: prompt }] }, "channel", sink);
    if (!result || result.stop_reason === "refusal") return;
    const summary = (result.content ?? []).filter((b) => b.type === "text").map((b) => b.text).join("").replace(/\s+/g, " ").trim().slice(0, SUMMARY_CAP);
    if (!summary) return;
    await channelMemorySchema.updateOne({ _id: channel.id }, { $set: { summary, lastMessageId: newestId, updatedAt: new Date() } }, { upsert: true });
    done = true;
  } catch (err) {
    log.warn("CHAT", "Saku channel summary refresh failed", err);
  } finally {
    refreshing.delete(channel.id);
    if (done) failedAt.delete(channel.id);
    else failedAt.set(channel.id, Date.now());
  }
}

// For the search_channel tool: lines further back than the channel log, newest first.
async function searchChannel(channel, query) {
  if (!isSakuChannel(channel) || !channel.messages?.fetch) return { matches: [] };
  const words = String(query ?? "")
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter((w) => w.length >= 3);
  if (!words.length) return { matches: [] };
  try {
    const { messages } = await readBack(channel, MAX_SEARCH_READ);
    const matches = messages
      .filter((m) => words.some((w) => String(m.cleanContent ?? "").toLowerCase().includes(w)))
      .slice(0, MAX_MATCHES)
      .map((m) => ({
        who: cleanName(m.member?.displayName || m.author?.username),
        when: new Date(m.createdTimestamp).toISOString().slice(0, 16).replace("T", " ") + " UTC",
        text: String(m.cleanContent).replace(/\s+/g, " ").slice(0, MATCH_TEXT_CAP),
      }));
    return { matches };
  } catch (err) {
    log.warn("CHAT", "Saku channel search failed", err);
    return { matches: [] };
  }
}

module.exports = { isSakuChannel, channelSummary, refreshChannel, searchChannel, forgetFailures };

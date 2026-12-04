const axios = require("axios");
const { StickerFormatType } = require("discord.js");
const culvertSchema = require("../../schemas/culvertSchema.js");
const dayjs = require("dayjs");
const utc = require("dayjs/plugin/utc");
const { REQUEST_UA } = require("./wiki.js");
dayjs.extend(utc);
const { log } = require("../../lib/log.js");

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
// What a turn knows about where it is: the channel log, attached images, the server's channels, roles and
// emotes, and the people a message @mentions.

// ⎯⎯ Channel context ⎯⎯ //

const CONTEXT_MESSAGES = 30;
const CONTEXT_LINE_CAP = 220;
const CONTEXT_TOTAL_CAP = 4500;

// Display names are member-chosen and land in the prompt, so a line break, a tag or a quote in one
// could pass for a line of the prompt itself. Those are dropped; the name otherwise reads as typed.
const cleanName = (name) =>
  String(name ?? "")
    .replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]+/g, " ")
    .replace(/[<>`"\\\u201c\u201d\u201e\u201f\u2033\uff02]/g, "")
    .replace(/\s+/g, " ")
    .trim();
const speaker = (m) => cleanName(m.member?.displayName || m.author.username);

// "Name (to Target): text" — who a message was aimed at is what makes a multi-person thread
// readable, including which of Saku's own replies went to whom.
const contextLine = (m, targetName) => {
  const said = (m.cleanContent ?? "").replace(/\s+/g, " ").trim() || (m.attachments.size ? "[attachment]" : "");
  if (!said) return null;
  const body = said.length > CONTEXT_LINE_CAP ? `${said.slice(0, CONTEXT_LINE_CAP)}...` : said;
  return `${speaker(m)}${targetName ? ` (to ${targetName})` : ""}: ${body}`;
};

// The tail of a public channel, oldest first, so Saku can follow a live conversation, including its
// own public replies to other people. Public channel content only; ephemeral /chat never lands here.
async function recentChannelContext(channel, { before, replyTo } = {}) {
  if (!channel?.messages?.fetch) return { log: "", replyingTo: "" };
  try {
    const fetched = await channel.messages.fetch(before ? { limit: CONTEXT_MESSAGES, before } : { limit: CONTEXT_MESSAGES });
    const selfId = channel.client?.user?.id;
    // Reply targets are usually inside the same batch, so resolve them without extra API calls.
    const targetOf = (m) => {
      const id = m.reference?.messageId;
      const target = id ? fetched.get(id) : null;
      return target ? speaker(target) : null;
    };
    const lines = [...fetched.values()]
      .reverse()
      .filter((m) => !m.author.bot || m.author.id === selfId)
      .map((m) => contextLine(m, targetOf(m)))
      .filter(Boolean);
    let transcript = lines.join("\n");
    if (transcript.length > CONTEXT_TOTAL_CAP) transcript = transcript.slice(-CONTEXT_TOTAL_CAP);

    // What the current message replies to decides what it's about, so it goes in the user turn
    // itself rather than being buried at the end of the log.
    let replyingTo = "";
    if (replyTo) {
      const target = fetched.get(replyTo) ?? (await channel.messages.fetch(replyTo).catch(() => null));
      if (target) replyingTo = contextLine(target, targetOf(target)) ?? "";
    }
    return { log: transcript, replyingTo };
  } catch (err) {
    log.error("CHAT", "Saku channel context failed", err?.message);
    return { log: "", replyingTo: "" };
  }
}

// ⎯⎯ Images ⎯⎯ //

const IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif"];
const MAX_IMAGES = 3;
// The API caps an image at 5MB as base64, which is about 3.75MB of raw bytes.
const MAX_IMAGE_BYTES = 3.75 * 1024 * 1024;
// A download is cut off past this, so a huge file costs the bot nothing before it is turned away.
const MAX_DOWNLOAD_BYTES = 8 * 1024 * 1024;
// The model shrinks anything longer than this on a side before reading it, so a bigger picture is asked
// of Discord's image proxy at that size: the same read for fewer bytes, and a phone screenshot over the
// byte cap fits instead of being dropped.
const MAX_EDGE = 1568;
// An embed's own url points wherever the member's link did; Discord's proxied copy is on Discord, so
// the bot never visits a stranger's server.
const DISCORD_HOST_RE = /(^|\.)(discordapp\.com|discordapp\.net|discord\.com)$/i;
const onDiscord = (url) => {
  try {
    const { protocol, hostname } = new URL(url);
    return protocol === "https:" && DISCORD_HOST_RE.test(hostname);
  } catch {
    return false;
  }
};

const stayOnDiscord = (options) => {
  if (!DISCORD_HOST_RE.test(options.hostname ?? "")) throw new Error("image redirect left Discord");
};

// The proxy resizes on request: the width and height asked for, long side at MAX_EDGE. A file over the
// byte cap is also asked for as a webp, which is a fraction of the size of the same png.
function fitted(url, width, height, tooHeavy = false) {
  const tooBig = width > MAX_EDGE || height > MAX_EDGE;
  if (!url || !(tooBig || tooHeavy)) return url;
  const fit = new URL(url);
  if (tooBig) {
    const scale = MAX_EDGE / Math.max(width, height);
    fit.searchParams.set("width", String(Math.round(width * scale)));
    fit.searchParams.set("height", String(Math.round(height * scale)));
  }
  if (tooHeavy) fit.searchParams.set("format", "webp");
  return fit.toString();
}

/**
 * Everything in one message Saku can look at: image attachments, pictures Discord shows for a pasted
 * link (an image link, a gif, a picture in another bot's embed) and stickers. Link previews that are
 * only a thumbnail beside an article are left out: they are rarely what someone is asking about.
 *
 * @param {object|null} message a Discord message, or anything with attachments, embeds and stickers
 * @param {"theirs"|"reply"} from whether it is their own message or the one they replied to
 * @returns {Array<{url: string, from: string}>}
 */
function imagesIn(message, from = "theirs") {
  if (!message) return [];
  const found = [];
  for (const a of message.attachments?.values?.() ?? []) {
    if (!IMAGE_TYPES.includes(String(a.contentType).toLowerCase())) continue;
    const big = a.width > MAX_EDGE || a.height > MAX_EDGE || a.size > MAX_IMAGE_BYTES;
    found.push({ url: big && a.proxyURL ? fitted(a.proxyURL, a.width, a.height, a.size > MAX_IMAGE_BYTES) : a.url, from });
  }
  for (const e of message.embeds ?? []) {
    const pic = e.image ?? (["image", "gifv"].includes(e.data?.type) ? e.thumbnail : null);
    if (pic?.proxyURL) found.push({ url: fitted(pic.proxyURL, pic.width, pic.height), from });
  }
  for (const s of message.stickers?.values?.() ?? []) {
    if (s.format !== StickerFormatType.Lottie && s.url) found.push({ url: s.url, from });
  }
  return found;
}

// What the bytes are, read from the file itself: the API refuses an image whose stated type is wrong,
// and a header or a file name can be.
function sniffType(bytes) {
  if (bytes.length < 12) return null;
  if (bytes[0] === 0x89 && bytes.toString("latin1", 1, 4) === "PNG") return "image/png";
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (bytes.toString("latin1", 0, 4) === "GIF8") return "image/gif";
  if (bytes.toString("latin1", 0, 4) === "RIFF" && bytes.toString("latin1", 8, 12) === "WEBP") return "image/webp";
  return null;
}

/**
 * Discord gives URLs and the model needs bytes, so this pulls the first few it can read, their own
 * message's first. A failed or unreadable one is skipped; it never costs the reply.
 *
 * @param {Array<{url: string, from?: string}>} sources from imagesIn
 * @returns {Promise<Array<{mimeType: string, data: string, from: string}>>}
 */
async function collectImages(sources) {
  const seen = new Set();
  const usable = (sources ?? []).filter((s) => onDiscord(s.url) && !seen.has(s.url) && seen.add(s.url)).slice(0, MAX_IMAGES);
  const images = await Promise.all(
    usable.map(async (s) => {
      try {
        const { data } = await axios.get(s.url, { responseType: "arraybuffer", timeout: 12000, maxContentLength: MAX_DOWNLOAD_BYTES, beforeRedirect: stayOnDiscord, headers: REQUEST_UA });
        const bytes = Buffer.from(data);
        const mimeType = sniffType(bytes);
        if (!mimeType || bytes.length > MAX_IMAGE_BYTES) return null;
        return { mimeType, data: bytes.toString("base64"), from: s.from ?? "theirs" };
      } catch (err) {
        log.error("CHAT", "Saku image fetch failed", err?.message);
        return null;
      }
    })
  );
  return images.filter(Boolean);
}

// The images as the model sees them, each after a line saying whose it is.
const imageContent = (images) =>
  images.flatMap((img, i) => [
    { type: "text", text: `Image ${i + 1}: ${img.from === "reply" ? "from the message they are replying to" : "they sent this"}` },
    { type: "image", source: { type: "base64", media_type: img.mimeType, data: img.data } },
  ]);

const imageBlock = (images) =>
  images.length
    ? `\n\nIMAGES: ${images.length === 1 ? "an image comes" : `${images.length} images come`} with their message, each labelled: one they sent (an attachment, a sticker, or the picture from a link they pasted), or one from the message they are replying to, which is what they want you to look at. Look at it and respond to what is actually in it.
- Gear, potentials, flames, star force, a boss drop, a clear screen, a culvert score screen: read it and react like a guildmate would, and be specific about what you can see.
- Only state numbers or item names you can genuinely read in the image. If it's blurry, cropped, or you're unsure, say what you can make out and ask rather than guessing. The no-fabrication rule covers images too.
- If it's a culvert score screenshot, you cannot log it for them: tell them to run /culvert gpq with that number. You still can't put a score in the database yourself.
- If they just posted a meme or something unrelated, react to it briefly and move on.`
    : "";

// ⎯⎯ Server context ⎯⎯ //

// The server has 156 channels, 141 roles and 316 emotes, so this pulls the parts worth knowing:
// where to send people, how they want to be referred to, and which emotes are ours.
const PRONOUN_ROLES = ["He/Him", "She/Her", "They/Them", "Ze/Zir"];
// Built once: the roles it filters out are fixed, so rebuilding this per turn was pure churn.
const SKIP_ROLE_RE = new RegExp(`^(${PRONOUN_ROLES.join("|")}|Africa|Asia|Europe|North America|Oceania|South America|Name)$`, "i");
const SKIP_CHANNELS = /archive|joinlog|blacklist|admin|inactive|afk|vc\b|log$|^ticket-|^\d{4}-/i;
const KEY_CHANNELS = /culvert|gpq|saku$|sakuroom|question|announcement|flag-race|maple-roles|guide|lounge|suggestion|mvp-train/i;
const CHANNEL_LIMIT = 14;
// The guild has 145 saku* emotes and listing all of them cost ~840 tokens on every request, so the
// prompt lists only this hand-picked set (edit freely; names are matched lowercase, animated ones
// work the same). repairEmotes still resolves ANY real saku* emote the model echoes from the channel
// log, so unlisted ones render fine when they come up, the model just doesn't reach for them.
const EMOTE_ALLOWLIST = new Set([
  "sakusip", "sakusus", "sakuthumbshadow", "sakupog", "sakusalute", "sakuhuh", "sakuflushed",
  "sakusad", "sakucool", "sakucute", "sakustare", "sakuicant", "sakupray", "sakuban", "sakucaught",
  "sakuclap", "sakucop", "sakucopium", "sakudead", "sakudrool", "sakugunl", "sakuhmm", "sakuknife",
  "sakunotlikethis", "sakunoted", "sakuok", "sakuparty", "sakupeek", "sakureee", "sakureverse",
  "sakushy", "sakuthumbsup", "sakusweat", "sakusmug", "sakuthink", "sakuwave", "sakuwow", "sakuyap",
]);
const EMOJI_LIMIT = 200;

const pronounsOf = (member) => PRONOUN_ROLES.filter((p) => member?.roles?.cache?.some((r) => r.name === p)).join(" / ");

// Scheduled events need a real API call, so they're refreshed on a timer and read from cache. A reply
// never waits on them.
//
// Pinned messages used to be read the same way and fed into the prompt as "the guild's own rules".
// Measured against the real server it was not earning its place: nine channels matched the filter and
// only an arbitrary four were read, two pins deep each, and most of those pins are images that carry
// no text at all — so of eight slots, three had anything in them, one of which was cut off mid-sentence
// at 220 characters. Meanwhile the notes actually worth knowing (the daily flag race times, the mule
// guild) sat further down the same pin lists and never loaded. Fetching them cost four API calls every
// six hours to put ~126 tokens of trivia in front of every single reply.
const EXTRAS_TTL = 6 * 60 * 60 * 1000;
const extras = { at: 0, events: [], loading: false };
const serverExtrasStale = () => Date.now() - extras.at > EXTRAS_TTL;

// Returns how many scheduled events were cached, or undefined when a refresh was already running.
async function refreshServerExtras(guild) {
  if (!guild || extras.loading) return;
  extras.loading = true;
  try {
    const scheduled = await guild.scheduledEvents.fetch().catch(() => null);
    extras.events = [...(scheduled?.values() ?? [])]
      .sort((a, b) => (a.scheduledStartTimestamp ?? 0) - (b.scheduledStartTimestamp ?? 0))
      .slice(0, 5)
      .map((e) => {
        const when = e.scheduledStartAt ? dayjs(e.scheduledStartAt).utc().format("MMM D, HH:mm") + " UTC" : "no date set";
        const what = e.description ? ` - ${e.description.replace(/\s+/g, " ").slice(0, 110)}` : "";
        return `${e.name} (${when})${what}`;
      });

    extras.at = Date.now();
    log.debug("CHAT", `Saku server context: ${extras.events.length} scheduled events cached`);
    return extras.events.length;
  } finally {
    extras.loading = false;
  }
}

// The stable block is identical for every request until the server itself changes, so it's rebuilt
// only when the channel/role/emote cache sizes move (or hourly, to catch renames), not per message.
let stableCache = { key: "", at: 0, text: "" };

function stableServerContext(guild) {
  const key = `${guild.id}:${guild.channels.cache.size}:${guild.roles.cache.size}:${guild.emojis.cache.size}`;
  if (stableCache.key === key && Date.now() - stableCache.at < 60 * 60 * 1000) return stableCache.text;

  // Ranked once per channel rather than inside the comparator, which re-ran the regex on both sides
  // of every comparison: a few hundred channels meant thousands of regex tests to order a list of 20.
  const channels = [...guild.channels.cache.values()]
    .filter((c) => c.isTextBased?.() && !c.isThread?.() && !SKIP_CHANNELS.test(c.name))
    .map((c) => ({ c, rank: (KEY_CHANNELS.test(c.name) ? 2 : 0) + (c.topic ? 1 : 0) }))
    .sort((a, b) => b.rank - a.rank)
    .slice(0, CHANNEL_LIMIT)
    .map(({ c }) => `#${c.name}${c.topic ? ` (${c.topic.replace(/\s+/g, " ").slice(0, 55)})` : ""}`);

  const roles = [...guild.roles.cache.values()]
    .filter((r) => r.name !== "@everyone" && !r.managed && !SKIP_ROLE_RE.test(r.name) && /^[\w\s'()-]{2,24}$/.test(r.name))
    .sort((a, b) => b.position - a.position)
    .slice(0, 10)
    .map((r) => r.name);

  // Only the curated set is offered. Deduped on the EXACT name, because Discord lets two emotes
  // share one and showing the same :name: twice only spends tokens.
  const seenEmotes = new Set();
  const emotes = [];
  for (const emote of guild.emojis.cache.values()) {
    const name = emote.name.toLowerCase();
    if (!EMOTE_ALLOWLIST.has(name) || seenEmotes.has(name)) continue;
    seenEmotes.add(name);
    emotes.push(emote);
    if (emotes.length >= EMOJI_LIMIT) break;
  }

  const text =
    (channels.length ? `\n\nChannels worth knowing, use them to point people to the right place instead of guessing: ${channels.join(", ")}.` : "") +
    (emotes.length
      ? `\nYOUR emotes, the only ones you may ever use, written as :name: exactly as listed: ${emotes.map((e) => `:${e.name}:`).join(" ")}. The server has hundreds of others and every one of them is off limits to you.` +
        // The one-per-reply cap and the gap between emotes are enforced deterministically after the
        // fact, so they are not restated here: asking three times did not work and cost tokens.
        `\nUse them RARELY, and the ordinary case is none at all. Most of your replies must contain NO emote whatsoever. Only reach for one when the moment genuinely earns it, and never as decoration on a normal answer.`
      : "") +
    (roles.length ? `\nNotable roles: ${roles.join(", ")}. Members grab their own pronoun, region, and interest roles from the roles channel, so send them there rather than offering to assign anything.` : "") +
    `\nMembers pick pronoun roles here. When you talk ABOUT someone, use the pronouns listed for them below; if none are listed, use they/them rather than guessing from a name.`;
  stableCache = { key, at: Date.now(), text };
  return text;
}

function serverContext(guild, channel) {
  if (!guild) return { stable: "", volatile: "" };
  return {
    // Split so the stable ~600 tokens sit in the cached prefix. Implicit caching matches a PREFIX,
    // and the caller block right after this carries a clock, so anything placed after it is fresh on
    // every request no matter how unchanging it is.
    stable: stableServerContext(guild),
    // Moves with the channel, the member count, or the event refresh, so it stays downstream.
    volatile:
      `\n\nTHIS SERVER: ${guild.name}, ${guild.memberCount} members${channel?.name ? `, and you're replying in #${channel.name} right now` : ""}.` +
      (extras.events.length ? `\nScheduled server events: ${extras.events.join(" | ")}. Mention these when someone asks what's coming up.` : ""),
  };
}

const MENTION_RE = /<@!?(\d+)>/g;

// A real @mention names one exact person, so resolve it to that member and their linked characters
// instead of leaving the model to guess from a display name.
async function resolveMentions(text, guild) {
  const ids = [...new Set([...String(text).matchAll(MENTION_RE)].map((m) => m[1]))];
  if (!ids.length) return { text: String(text), people: [] };

  const docs = await culvertSchema.find({ _id: { $in: ids } }, "characters").lean();
  const charactersById = new Map(docs.map((d) => [String(d._id), (d.characters ?? []).map((c) => c.name)]));

  let resolved = String(text);
  const people = ids.map((id) => {
    const member = guild?.members?.cache?.get(id);
    const name = cleanName(member?.displayName ?? member?.user?.username) || "unknown user";
    resolved = resolved.replace(new RegExp(`<@!?${id}>`, "g"), `@${name}`);
    return { name, pronouns: pronounsOf(member), characters: charactersById.get(id) ?? [] };
  });
  return { text: resolved, people };
}

module.exports = { cleanName, contextLine, recentChannelContext, imagesIn, collectImages, imageContent, imageBlock, pronounsOf, serverExtrasStale, refreshServerExtras, serverContext, resolveMentions };

const path = require("node:path");

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
// Saku's running summary of its own channel, and the search further back in it. Only Saku's channel
// gets either; a failed fetch or request leaves the old summary alone. Mongo, the channel and the
// background model are stand-ins.
//
// Run: node tests/channelMemory.js

const docs = new Map();
const fakeMemory = {
  findById: (id) => ({ lean: async () => (docs.has(id) ? { ...docs.get(id) } : null) }),
  updateOne: async (filter, update) => {
    docs.set(filter._id, { _id: filter._id, ...(docs.get(filter._id) ?? {}), ...update.$set });
  },
};
const memPath = require.resolve(path.join(__dirname, "../src/schemas/channelMemorySchema.js"));
require.cache[memPath] = { id: memPath, filename: memPath, loaded: true, exports: fakeMemory };

let prompts = [];
let summaryReply = "The channel talks about bossing.";
const background = require("../src/features/chat/background.js");
let allowed = true;
background.backgroundAllowed = async () => allowed;
background.backgroundMessage = async (params) => {
  prompts.push(params.messages[0].content);
  return summaryReply === null ? null : { content: [{ type: "text", text: summaryReply }] };
};

const { CHANNELS } = require("../src/config/ids.js");
const { channelSummary, refreshChannel, searchChannel, isSakuChannel, forgetFailures } = require("../src/features/chat/channelMemory.js");

let failed = 0;
const check = (name, ok, detail = "") => {
  if (!ok) failed++;
  console.log(`${ok ? "pass" : "FAIL"}  ${name}${detail ? ` — ${detail}` : ""}`);
};

const SELF = "800000000000000001";
const HOUR = 60 * 60 * 1000;

// Messages oldest first; ids increase with time, like Discord's.
function fakeChannel(id, count, { fail = false, text = (i) => `message number ${i}` } = {}) {
  const base = 10_000n;
  const messages = Array.from({ length: count }, (_, i) => ({
    id: String(base + BigInt(i)),
    author: { id: i % 7 === 6 ? "700000000000000009" : `90000000000000${100 + (i % 3)}`, bot: i % 7 === 6, username: `member${i % 3}` },
    member: { displayName: `Member${i % 3}` },
    cleanContent: text(i),
    attachments: { size: 0 },
    createdTimestamp: Date.UTC(2026, 11, 1) + i * 60000,
    reference: null,
  }));
  const fetches = [];
  return {
    id,
    client: { user: { id: SELF } },
    fetches,
    messages: {
      fetch: async (opts) => {
        fetches.push(opts);
        if (fail) throw new Error("Missing Access");
        let list = messages;
        if (opts.before) list = list.filter((m) => BigInt(m.id) < BigInt(opts.before));
        list = list.slice(-opts.limit).reverse();
        return new Map(list.map((m) => [m.id, m]));
      },
    },
  };
}

(async () => {
  const other = fakeChannel("123", 50);
  check("isSakuChannel knows Saku's channel", isSakuChannel({ id: CHANNELS.SAKU_YAPS }) && !isSakuChannel(other) && !isSakuChannel(null));
  docs.set("123", { _id: "123", summary: "should never be read", updatedAt: new Date(0) });
  await refreshChannel(other);
  check("other channels get nothing", (await channelSummary(other)) === "" && other.fetches.length === 0 && prompts.length === 0);

  const yaps = fakeChannel(CHANNELS.SAKU_YAPS, 400);
  await refreshChannel(yaps);
  const saved = docs.get(CHANNELS.SAKU_YAPS);
  check("a first refresh reads up to 300 messages", yaps.fetches.length === 3 && prompts.length === 1 && prompts[0].includes("message number 399") && !prompts[0].includes("message number 99\n"), String(yaps.fetches.length));
  check("other bots are left out", !prompts[0].includes("message number 6\n") && !prompts[0].includes("message number 398"));
  check("the summary and the newest message id are saved", saved?.summary === "The channel talks about bossing." && saved.lastMessageId === "10399");
  check("channelSummary reads it back", (await channelSummary(yaps)) === "The channel talks about bossing.");

  prompts = [];
  yaps.fetches.length = 0;
  await refreshChannel(yaps);
  check("fresh summary is not refreshed", prompts.length === 0 && yaps.fetches.length === 0);

  docs.get(CHANNELS.SAKU_YAPS).updatedAt = new Date(Date.now() - 7 * HOUR);
  docs.get(CHANNELS.SAKU_YAPS).lastMessageId = "10390";
  await refreshChannel(yaps);
  check("refresh reads only new messages", prompts.length === 1 && prompts[0].includes("message number 399") && !prompts[0].includes("message number 389") && prompts[0].includes("The channel talks about bossing."));

  const broken = fakeChannel(CHANNELS.SAKU_YAPS, 10, { fail: true });
  docs.set(CHANNELS.SAKU_YAPS, { _id: CHANNELS.SAKU_YAPS, summary: "old summary", lastMessageId: "1", updatedAt: new Date(Date.now() - 7 * HOUR) });
  await refreshChannel(broken);
  check("fetch failure keeps old summary", docs.get(CHANNELS.SAKU_YAPS).summary === "old summary");
  const retry = fakeChannel(CHANNELS.SAKU_YAPS, 10);
  await refreshChannel(retry);
  check("a failed refresh waits before trying again", retry.fetches.length === 0 && docs.get(CHANNELS.SAKU_YAPS).summary === "old summary");

  forgetFailures();
  summaryReply = null;
  await refreshChannel(fakeChannel(CHANNELS.SAKU_YAPS, 10));
  check("a skipped request keeps old summary", docs.get(CHANNELS.SAKU_YAPS).summary === "old summary");
  summaryReply = "The channel talks about bossing.";

  forgetFailures();
  allowed = false;
  prompts = [];
  const paused = fakeChannel(CHANNELS.SAKU_YAPS, 10);
  await refreshChannel(paused);
  check("no Discord reads when background work may not run", paused.fetches.length === 0 && prompts.length === 0);
  allowed = true;
  forgetFailures();

  const deep = fakeChannel(CHANNELS.SAKU_YAPS, 600, { text: (i) => (i === 149 ? "remember the lotus clear last month" : `chatter ${i}`) });
  const found = await searchChannel(deep, "lotus");
  check("search finds older lines", found.matches.length === 1 && found.matches[0].text.includes("lotus") && found.matches[0].who === "Member2" && /^2026-12-01/.test(found.matches[0].when), JSON.stringify(found));
  check("search reads at most 500 messages back", deep.fetches.length === 5);
  check("search is only for Saku's channel", (await searchChannel(other, "lotus")).matches.length === 0);
  check("search survives a failed fetch", (await searchChannel(fakeChannel(CHANNELS.SAKU_YAPS, 5, { fail: true }), "lotus")).matches.length === 0);

  console.log(failed ? `${failed} failed` : "all passed");
  process.exit(failed ? 1 : 0);
})();

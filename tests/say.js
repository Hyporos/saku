const path = require("node:path");
const { ChannelType, PermissionFlagsBits, PermissionsBitField } = require("discord.js");
const { inject } = require("./fakeModel.js");

// Injected before the command loads, so this runs with no database.
const logged = [];
inject(path.join(__dirname, "../src/schemas/actionLogSchema.js"), { create: async (row) => logged.push(row) });
const say = require("../src/commands/utility/say.js");

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
// /say posts only where the bee could post themselves, and pings only roles anyone may mention
// (decision 16). No database, no Discord.
//
// Run: node tests/say.js

let failed = 0;
const check = (name, ok, detail = "") => {
  console.log(`${ok ? "pass" : "FAIL"}  ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failed++;
};

const BEE = { id: "300000000000000002" };
const F = PermissionFlagsBits;

const channelWith = (bits, { type = ChannelType.GuildText, thread = false, locked = false, members = [] } = {}) => {
  const sent = [];
  return {
    sent,
    type,
    name: "general",
    locked,
    isThread: () => thread,
    toString: () => "#general",
    permissionsFor: () => new PermissionsBitField(bits),
    members: { fetch: async (id) => (members.includes(id) ? { id } : Promise.reject(new Error("Unknown member"))) },
    send: async (payload) => sent.push(payload),
  };
};

const guild = {
  roles: {
    cache: new Map([
      ["111", { mentionable: true }],
      ["222", { mentionable: false }],
    ]),
  },
};

const run = async (channel, message = "hello") => {
  const replies = [];
  await say.execute({
    user: BEE,
    member: BEE,
    guild,
    options: { getString: () => message, getChannel: () => channel },
    deferReply: async () => {},
    editReply: async (p) => replies.push(p.content),
  });
  return replies[0] ?? "";
};

(async () => {
  const blind = channelWith([]);
  const blindReply = await run(blind);
  check("a channel the bee can't see is refused", blind.sent.length === 0 && /can't see/.test(blindReply), blindReply);

  const readOnly = channelWith([F.ViewChannel]);
  const readOnlyReply = await run(readOnly);
  check("a channel the bee can't post in is refused", readOnly.sent.length === 0 && /can't send messages/.test(readOnlyReply), readOnlyReply);

  const open = channelWith([F.ViewChannel, F.SendMessages]);
  const okReply = await run(open, "hi <@&111> and <@&222> and <@&111>");
  check("a channel the bee can post in gets the message", open.sent.length === 1 && /^Sent the message in /.test(okReply), okReply);
  const mentions = open.sent[0]?.allowedMentions;
  check("...a mentionable role pings", mentions?.roles?.length === 1 && mentions.roles[0] === "111", JSON.stringify(mentions));
  check("...users still ping, everyone and here don't", JSON.stringify(mentions?.parse) === '["users"]');
  check("...and it is logged", logged.length === 1 && logged[0].actorId === BEE.id);

  const threadNoSend = channelWith([F.ViewChannel, F.SendMessages], { type: ChannelType.PublicThread, thread: true });
  check("a thread needs Send Messages in Threads", /can't send messages/.test(await run(threadNoSend)) && threadNoSend.sent.length === 0);

  const thread = channelWith([F.ViewChannel, F.SendMessagesInThreads], { type: ChannelType.PublicThread, thread: true });
  await run(thread);
  check("a public thread the bee can post in gets the message", thread.sent.length === 1);

  const locked = channelWith([F.ViewChannel, F.SendMessagesInThreads], { type: ChannelType.PublicThread, thread: true, locked: true });
  check("a locked thread is refused without Manage Threads", /locked/.test(await run(locked)) && locked.sent.length === 0);

  const privateOut = channelWith([F.ViewChannel, F.SendMessagesInThreads], { type: ChannelType.PrivateThread, thread: true });
  check("a private thread the bee isn't in is refused", /private thread/.test(await run(privateOut)) && privateOut.sent.length === 0);

  const privateIn = channelWith([F.ViewChannel, F.SendMessagesInThreads], { type: ChannelType.PrivateThread, thread: true, members: [BEE.id] });
  await run(privateIn);
  check("a private thread the bee is in gets the message", privateIn.sent.length === 1);

  const none = say.allowedMentionsFor("no roles here", guild);
  check("a message with no role mentions pings no roles", none.roles.length === 0);

  console.log(failed ? `\n${failed} FAILED` : "\nall passed");
  process.exit(failed ? 1 : 0);
})();

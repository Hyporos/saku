const path = require("node:path");

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
// The ❓ and 💳 reactions on Saku's replies: guild members only, once per message and kind, silent when
// there is nothing to show, and both under the chat cooldown. Discord, the starboard, the usage
// document and the model are stand-ins.
//
// Run: node tests/chatReactions.js

const stub = (file, exports) => {
  const resolved = require.resolve(path.join(__dirname, "../src", file));
  require.cache[resolved] = { id: resolved, filename: resolved, loaded: true, exports };
};
stub("schemas/usageSchema.js", { findById: () => ({ lean: async () => null }), updateOne: async () => ({}) });
stub("domain/starboard.js", {
  syncStarboard: async () => {},
  isStarEmoji: () => false,
  fetchFullReaction: async () => true,
  starRejection: () => null,
  rejectStar: async () => {},
  STARBOARD_CHANNEL_ID: "starboard",
});

let explained = 0;
const model = require("../src/features/chat/model.js");
model.createMessage = async (params) => {
  explained++;
  return { model: params.model, stop_reason: "end_turn", content: [{ type: "text", text: "Here is the working." }], usage: {} };
};

const { ROLES } = require("../src/config/ids.js");
const { rememberTurn } = require("../src/features/chat/index.js");
const handler = require("../src/events/messageReactionAdd.js");

let failed = 0;
const check = (name, ok, detail = "") => {
  if (!ok) failed++;
  console.log(`${ok ? "pass" : "FAIL"}  ${name}${detail ? ` — ${detail}` : ""}`);
};

const SAKU = "saku";
const replies = [];
const memberOf = (roles) => ({ roles: { cache: { has: (id) => roles.includes(id) } } });
const members = new Map([
  ["m1", memberOf([ROLES.MEMBER])],
  ["m2", memberOf([ROLES.MEMBER])],
  ["m3", memberOf([ROLES.MEMBER])],
  ["m4", memberOf([ROLES.MEMBER])],
  ["m5", memberOf([ROLES.MEMBER])],
  ["friend", memberOf([])],
]);
const guild = { members: { fetch: async (id) => members.get(id) ?? Promise.reject(new Error("unknown member")) } };
const message = (id) => ({
  id,
  guild,
  author: { id: SAKU },
  channel: { sendTyping: async () => {} },
  reply: async (payload) => replies.push({ id, content: payload.content }),
});
const react = (msg, emoji, userId) => handler.execute({ emoji: { name: emoji }, message: msg, client: { user: { id: SAKU }, users: { send: async () => {} } } }, { id: userId, bot: false });

const record = () => ({ question: "q", reply: "a", tools: [], toolData: [], usage: { requests: 1, prompt: 10, output: 5, cached: 0, written: 0, rounds: 0, byModel: {} }, ms: 1000 });

(async () => {
  const known = message("known");
  rememberTurn("known", record());

  await react(message("unknown"), "❓", "m1");
  check("a reaction on a message with no record stays silent", replies.length === 0 && explained === 0);

  await react(known, "💳", "friend");
  check("someone outside the guild gets nothing", replies.length === 0);

  await react(known, "💳", "m1");
  check("a member gets the card", replies.length === 1 && replies[0].content.includes("Cost"));
  await react(known, "💳", "m2");
  check("a second card on the same message does nothing", replies.length === 1);

  await react(known, "❓", "m1");
  check("the card shares the chat cooldown with the question mark", explained === 0 && replies.length === 1);
  await react(known, "❓", "m3");
  check("a member gets the explanation", explained === 1 && replies.length === 2);
  await react(known, "❓", "m2");
  check("a second question mark on the same message does nothing", explained === 1 && replies.length === 2);

  // Two question marks landing together: the pause check awaits, and only one may buy a request.
  rememberTurn("race", record());
  const race = message("race");
  await Promise.all([react(race, "❓", "m4"), react(race, "❓", "m5")]);
  check("two question marks landing together buy one explanation", explained === 2, String(explained));

  console.log(failed ? `${failed} failed` : "all passed");
  process.exit(failed ? 1 : 0);
})();

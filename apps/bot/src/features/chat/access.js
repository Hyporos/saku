const { CHANNELS, ROLES, USERS, isBee } = require("../../config/ids.js");

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
// Who may talk to Saku, where, and how often. Checked by /chat and the mention handler before a turn runs.

// Chat is guild-members-only: Friends, roleless users, and DMs (no member object) are turned away.
const canChat = (member, userId) => Boolean(member?.roles?.cache?.has(ROLES.MEMBER)) || isBee(member, userId);
const NOT_MEMBER_NOTICE = "Chatting with me is a guild member thing, sorry.";

// Mentions are public, so for members they are confined to the one channel meant for talking to Saku.
// /chat is unaffected wherever it is used, because its replies are ephemeral and clutter nobody.
const MENTION_CHANNEL_ID = CHANNELS.SAKU_YAPS;
const canMentionAnywhere = (member, userId) => isBee(member, userId) || userId === USERS.MICHE;
// Discord only renders a slash command as a clickable link in its </name:id> form, and the id is only
// known once the application's commands have been fetched. Until ready.js supplies it this stays as
// plain text, which still reads correctly, so a failed lookup costs the link and nothing else.
let chatCommandMention = "/chat";
const setChatCommandId = (id) => {
  if (id) chatCommandMention = `</chat:${id}>`;
};
const wrongChannelNotice = () =>
  `Ping me over in <#${MENTION_CHANNEL_ID}> and I'll answer you there, or use ${chatCommandMention} to speak to me privately.`;

// One rate limit per person, shared by /chat and @mentions. It lives here rather than in each entry
// point because the thing being rationed is a model request, not a transport: a map per entry point
// meant alternating between the two handed out double the intended rate.
const CHAT_COOLDOWN_MS = 6000;
const chatCooldowns = new Map();
function onCooldown(userId) {
  const now = Date.now();
  if (now - (chatCooldowns.get(userId) ?? 0) < CHAT_COOLDOWN_MS) return true;
  chatCooldowns.set(userId, now);
  return false;
}

module.exports = { canChat, NOT_MEMBER_NOTICE, MENTION_CHANNEL_ID, canMentionAnywhere, setChatCommandId, wrongChannelNotice, onCooldown };

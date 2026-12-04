const { Events, MessageFlags } = require("discord.js");
const { log } = require("../lib/log.js");
const {
  askSaku,
  startTurn,
  isBee,
  canChat,
  canMentionAnywhere,
  imagesIn,
  collectImages,
  onCooldown,
  rememberTurn,
  MENTION_CHANNEL_ID,
  NOT_MEMBER_NOTICE,
  wrongChannelNotice,
} = require("../features/chat/index.js");

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
// Pinging @Saku in a message triggers the same AI chat as /chat (shared brain + per-user memory).

// /chat gets Discord's own "Saku is thinking..." for free from deferReply, but a mention has no
// interaction to defer, and the typing indicator it used instead expires after about ten seconds. A
// turn that chains tool calls or wiki lookups runs well past that and leaves the channel dead
// silent with nothing pending. So the indicator gets refreshed, and once a turn is visibly slow Saku
// says so out loud. The notice is edited into the real reply, so the usual two second turn never
// shows it and no placeholder is ever left sitting in the channel.

// ⎯⎯ Pasted links ⎯⎯ //

// Discord adds the picture for a pasted link a moment after the message arrives, so a message with a
// link and no picture yet is read again once, after that moment.
const EMBED_WAIT_MS = 1500;
const LINK_RE = /https?:\/\//i;

async function withEmbeds(message, text) {
  if (!LINK_RE.test(text) || message.embeds.length) return message;
  await new Promise((resolve) => setTimeout(resolve, EMBED_WAIT_MS));
  return (await message.fetch().catch(() => null)) ?? message;
}

// ⎯⎯ Emoji-only replies ⎯⎯ //

// Replying to a message pings its author by default, so a one-emoji reply to something Saku said
// arrives here looking like a question. It isn't: people use it exactly the way they use a reaction,
// usually because the message has scrolled far enough up to be awkward to react to. Answering it
// starts a conversation nobody asked for, so an emoji-only reply to Saku is left alone.
const CUSTOM_EMOTE = /<a?:\w+:\d+>/g;
// Extended_Pictographic plus skin tones, flags, the variation selector and the joiner. Deliberately
// NOT Emoji_Component, which counts the digits 0-9 as emoji and would swallow "12" as a reaction.
const PICTOGRAPH = /[\p{Extended_Pictographic}\p{Emoji_Modifier}\p{Regional_Indicator}️‍]/gu;
// Needs at least one real emoji, so whitespace alone is not mistaken for a reaction.
const isJustEmoji = (text) => Boolean(text.trim()) && !text.replace(CUSTOM_EMOTE, "").replace(PICTOGRAPH, "").trim();

// repliedUser is only populated when the reply kept its ping, so the reference is fetched when it
// isn't. Only reached for messages that are already emoji-only, so it costs nothing on normal turns.
async function repliedToSaku(message) {
  const me = message.client.user.id;
  if (message.mentions.repliedUser?.id === me) return true;
  const ref = await message.channel.messages.fetch(message.reference.messageId).catch(() => null);
  return ref?.author?.id === me;
}

// ⎯⎯ Thinking indicator ⎯⎯ //

const TYPING_REFRESH_MS = 8000;
// Measured end to end, an inlined answer is about 3.2s and a news lookup about 4.3s, so anything
// under ~5s is just a normal turn and the typing indicator covers it. Only a tool chain or a wiki
// drill-down runs past this, which is exactly when a silent channel starts looking broken.
const THINKING_AFTER_MS = 6000;
const THINKING_NOTICE = "*Saku is thinking...*";

function thinkingIndicator(message) {
  const ping = () => message.channel.sendTyping().catch(() => {});
  let posting = null; // the promise, not the message: the reply can land while it's still sending
  let settled = false;

  const typing = setInterval(ping, TYPING_REFRESH_MS);
  const slow = setTimeout(() => {
    if (settled) return;
    // Pings them here rather than on the edit, so a slow turn notifies once, up front.
    posting = message.reply({ content: THINKING_NOTICE, allowedMentions: { repliedUser: true, parse: [] } }).catch(() => null);
  }, THINKING_AFTER_MS);

  return async (payload) => {
    settled = true;
    clearInterval(typing);
    clearTimeout(slow);
    const notice = posting ? await posting : null;
    if (notice) return notice.edit(payload).catch(() => {});
    return message.reply(payload).catch(() => {});
  };
}

module.exports = {
  name: Events.MessageCreate,
  async execute(message) {
    if (message.author.bot) return;
    if (message.mentions.everyone) return; // ignore @everyone / @here
    if (!message.mentions.users.has(message.client.user.id)) return; // must directly @Saku

    // Replying to a message pings its author automatically, so a plain reply to Saku arrives looking
    // exactly like an @mention. Only a mention written into the message body counts as being asked
    // for deliberately, which is what decides whether the wrong-channel redirect is warranted below.
    const mentionPattern = new RegExp(`<@!?${message.client.user.id}>`, "g");
    const pinged = mentionPattern.test(message.content);
    mentionPattern.lastIndex = 0; // .test on a /g regex leaves an offset behind

    // Strip Saku's mention out of the text; ignore if there's nothing to say and nothing to look at
    const text = message.content.replace(mentionPattern, "").trim();
    // A bare "@Saku" reply is asking it to look at the message replied to; it is dropped further down
    // if that message has nothing to look at.
    if (!text && !message.attachments.size && !message.stickers.size && !message.reference) return;

    // Treated as a reaction, not a question, and so is a sticker on its own. Attachments still count as
    // something to look at.
    const reaction = !text || isJustEmoji(text);
    if (message.reference && !message.attachments.size && reaction && (await repliedToSaku(message))) return;

    if (onCooldown(message.author.id)) return;

    if (!canChat(message.member, message.author.id)) {
      await message.reply({ content: NOT_MEMBER_NOTICE, allowedMentions: { parse: [] } }).catch(() => {});
      return;
    }

    // A mention is public, so for members it belongs in the one channel meant for it. Bees, the owner
    // and miche are unrestricted. Sent after the cooldown check on purpose, so someone pinging around
    // the server gets one pointer rather than a redirect in every channel they try.
    //
    // Only an actual ping earns the redirect. Someone replying to an old Saku message elsewhere,
    // often to talk ABOUT it rather than to it, gets nothing at all: answering them with a pointer
    // they never asked for is the same channel noise the restriction exists to prevent.
    if (message.channelId !== MENTION_CHANNEL_ID && !canMentionAnywhere(message.member, message.author.id)) {
      if (pinged) await message.reply({ content: wrongChannelNotice(), allowedMentions: { parse: [] } }).catch(() => {});
      return;
    }

    // The daily limits and one turn at a time. Past the cooldown, so a capped member hears it at most
    // once per cooldown rather than on every message.
    const gate = await startTurn(message.author.id, message.client);
    if (gate.notice) {
      await message.reply({ content: gate.notice, allowedMentions: { parse: [] } }).catch(() => {});
      return;
    }

    let settle = null;
    try {
      await message.channel.sendTyping().catch(() => {});
      const username = message.member?.displayName || message.author.username;
      // Their own pictures first, then the ones in the message they replied to: "@Saku what is this" on
      // someone else's screenshot is about that screenshot.
      // Saku's own replies carry nothing it hasn't already seen.
      const target = message.reference?.messageId ? await message.fetchReference().catch(() => null) : null;
      const theirTarget = target?.author?.id === message.client.user.id ? null : target;
      const images = await collectImages([...imagesIn(await withEmbeds(message, text)), ...imagesIn(theirTarget, "reply")]);
      if (!text && !images.length) return; // attachments weren't anything readable

      // Started only once there's definitely a reply coming, so an ignored message leaves no timers.
      settle = thinkingIndicator(message);
      let turn = null;
      const reply = await askSaku({
        onTurn: (record) => (turn = record),
        userId: message.author.id,
        username,
        message: text || (images.some((img) => img.from === "theirs") ? "(no text, they just sent this image)" : "(no text, they want you to look at the message they replied to)"),
        images,
        isBee: isBee(message.member, message.author.id),
        isPrivate: false, // public channel — no admin-only info here
        channel: message.channel,
        before: message.id,
        replyTo: message.reference?.messageId,
        guild: message.guild,
      });
      const sent = await settle({ content: reply, allowedMentions: { repliedUser: true, parse: [] }, flags: MessageFlags.SuppressEmbeds });

      // Filed under the id of the message people can actually see, so reacting to it with ❓ or 💳
      // can explain the answer or price it.
      if (sent?.id && turn) rememberTurn(sent.id, turn);
    } catch (err) {
      log.error("CHAT", "Saku mention chat failed", err);
      const notice = { content: "Saku's brain short-circuited. Try again in a moment.", allowedMentions: { parse: [] } };
      await (settle ? settle(notice) : message.reply(notice).catch(() => {}));
    } finally {
      gate.release();
    }
  },
};

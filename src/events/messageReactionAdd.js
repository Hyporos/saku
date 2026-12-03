const { Events } = require("discord.js");
const { syncStarboard, isStarEmoji, fetchFullReaction, starRejection, rejectStar, STARBOARD_CHANNEL_ID } = require("../domain/starboard.js");
const { recallTurn, formatTurnUsage, explainTurn, onCooldown, canChat, chatPaused } = require("../features/chat/index.js");
const { log } = require("../lib/log.js");

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

const EXPLAIN_EMOJI = "❓";
const RECEIPT_EMOJI = "💳";

// ❓ shows what a reply was built on, 💳 shows what it cost. Both only apply to Saku's own replies that
// are still in the turn memory (the recent few hundred), only for guild members, and each kind answers
// once per message: a later reaction of the same kind does nothing. Anything else gets no reply at
// all, so a reaction on a reminder or a starboard post stays quiet. Both share the chat cooldown, and
// ❓ (a real request) also rests while chat is paused for the day.
async function handleSakuReaction(reaction, user) {
  const emoji = reaction.emoji.name;
  if (emoji !== EXPLAIN_EMOJI && emoji !== RECEIPT_EMOJI) return false;

  const message = reaction.message;
  if (message.author?.id !== reaction.client.user.id) return false;

  const member = message.guild ? await message.guild.members.fetch(user.id).catch(() => null) : null;
  if (!canChat(member, user.id)) return true;

  const record = recallTurn(message.id);
  if (!record) return true;
  record.answered ??= new Set();
  if (record.answered.has(emoji)) return true;
  if (onCooldown(user.id)) return true;

  if (emoji === RECEIPT_EMOJI) {
    // Free: everything on the card was measured while the reply was being produced.
    record.answered.add(emoji);
    await message.reply({ content: formatTurnUsage(record), allowedMentions: { parse: [] } }).catch(() => {});
    return true;
  }

  // Marked before anything is awaited, so a second ❓ landing meanwhile can't buy another one. A
  // paused day takes the mark back, so the question mark works again once chat does.
  record.answered.add(emoji);
  if (await chatPaused(reaction.client)) {
    record.answered.delete(emoji);
    return true;
  }
  await message.channel.sendTyping().catch(() => {});
  const explanation = await explainTurn(record);
  await message
    .reply({ content: explanation ?? "I couldn't put the working together just now, sorry.", allowedMentions: { parse: [] } })
    .catch(() => {});
  return true;
}

module.exports = {
  name: Events.MessageReactionAdd,
  async execute(reaction, user) {
    if (user.bot) return;
    // A reaction on a message that has aged out of the cache arrives partial, with no author to check.
    if (!(await fetchFullReaction(reaction))) return;

    try {
      if (await handleSakuReaction(reaction, user)) return;
    } catch (error) {
      log.error("CHAT", "Saku reaction handler failed", error);
      return;
    }
    if (!isStarEmoji(reaction.emoji)) return;

    // Guild only. A DM has no starboard to reach and no channel worth posting a notice into, and
    // reaction.message.guild is the thing that tells the two apart.
    const message = reaction.message;
    if (!message.guild) return;

    // Stars on the starboard's own copies aren't votes, so they're left alone rather than policed.
    if (message.channelId !== STARBOARD_CHANNEL_ID) {
      const why = starRejection(message, user.id);
      if (why) {
        await rejectStar(reaction, user, why);
        return;
      }
    }

    // A star landed. Everything past this point (counting, posting, editing, taking it down) is the
    // same code the remove handler and the startup catch-up run, so the number can only be produced
    // one way.
    await syncStarboard(message, { reason: "star added" });
  },
};

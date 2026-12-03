const { MessageFlags } = require("discord.js");

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
// Every error Saku answers with is seen only by the person who ran the command, the button, the menu
// or the form; panels stay public (decision 53, Errors only you). Every error reply goes through here,
// and tests/errorReplies.js fails when one is sent some other way.

const CLEARED = { embeds: [], components: [], files: [], attachments: [] };

/**
 * Answers `interaction` with an error only its user can see, whatever state it is in:
 *
 * - not answered yet: an ephemeral reply;
 * - a command deferred or answered only-you: that reply becomes the error;
 * - a command deferred or answered in public (the "thinking" placeholder or a loading line): the
 *   public reply is deleted and the error follows up only-you, so the channel is left with nothing;
 * - a button, menu or form (its reply is the panel it sits on): the panel is left alone and the error
 *   follows up only-you.
 *
 * @param {Object} interaction - Any repliable interaction.
 * @param {string|Object} message - The error line, or reply options with `content`.
 * @returns {Promise<Object>} What discord.js returned for the message sent.
 */
async function replyError(interaction, message) {
  const options = typeof message === "string" ? { content: message } : { ...message };
  delete options.ephemeral;
  const flags = (options.flags ?? 0) | MessageFlags.Ephemeral;

  if (!interaction.deferred && !interaction.replied) return interaction.reply({ ...options, flags });

  const isComponent = Boolean(interaction.isMessageComponent?.() || interaction.isModalSubmit?.());
  if (!isComponent && interaction.ephemeral) {
    const edit = { ...CLEARED, ...options };
    delete edit.flags;
    return interaction.editReply(edit);
  }

  if (!isComponent) await interaction.deleteReply().catch(() => {});
  return interaction.followUp({ ...options, flags });
}

module.exports = { replyError };

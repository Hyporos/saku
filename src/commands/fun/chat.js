const {
  SlashCommandBuilder,
  MessageFlags,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ComponentType,
} = require("discord.js");
const { askSaku, startTurn, isBee, canChat, imagesIn, collectImages, onCooldown, NOT_MEMBER_NOTICE } = require("../../features/chat/index.js");
const userSchema = require("../../schemas/userSchema.js");
const { replyError } = require("../../lib/replies.js");
const { EMOJIS, CHANNELS } = require("../../config/ids.js");
const { ACCENT } = require("../../config/brand.js");
const { log } = require("../../lib/log.js");

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
// The reply is only-you, so each exchange is posted to the staff log instead (decision 58). A
// private-looking command should not start doing that unannounced, so the first /chat asks first and
// the answer is kept on the user document.

const CONSENT_NOTICE = `Before your first chat: **\`/chat\` is logged,** even though the reply here is only visible to you.

Confirm to send this message to Saku. You will only be asked once.`;
const CONSENT_SECONDS = 60;

// An embed field holds 1024 characters and rejects an empty one. The exchange is quoted, not
// summarised, so an overlong side is cut with a marker rather than losing the log entry.
const FIELD_CAP = 1024;
const fit = (text) => {
  const trimmed = String(text ?? "").trim() || "-";
  return trimmed.length > FIELD_CAP ? `${trimmed.slice(0, FIELD_CAP - 1)}…` : trimmed;
};

async function logExchange(interaction, question, answer, attachment) {
  const channel = await interaction.client.channels.fetch(CHANNELS.MEMBER_LOG).catch(() => null);
  if (!channel) return;

  const where = [`${interaction.user} in <#${interaction.channelId}>`];
  if (attachment) where.push(`**Image:** [${attachment.name}](${attachment.url})`);

  const embed = new EmbedBuilder()
    .setColor(ACCENT)
    .setAuthor({
      name: interaction.member?.displayName ?? interaction.user.username,
      iconURL: interaction.user.displayAvatarURL(),
    })
    .setTitle("Saku chat")
    .setDescription(where.join("\n"))
    .addFields({ name: "Asked", value: fit(question) }, { name: "Saku said", value: fit(answer) })
    .setTimestamp()
    .setFooter({ text: `ID: ${interaction.user.id}` });

  await channel.send({ embeds: [embed], allowedMentions: { parse: [] } });
}

// Asks for the one-time acknowledgement on the already deferred reply. On Confirm it stores the answer
// and the caller carries on editing the same reply. Returns false on Cancel or timeout, when nothing is
// asked of the model, so the turn never counts toward the daily limit.
async function askToLog(interaction) {
  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId("chat_confirm").setLabel("Confirm").setStyle(ButtonStyle.Success),
    new ButtonBuilder().setCustomId("chat_cancel").setLabel("Cancel").setStyle(ButtonStyle.Secondary)
  );

  const prompt = await interaction.editReply({ content: CONSENT_NOTICE, components: [row] });
  const press = await prompt
    .awaitMessageComponent({
      componentType: ComponentType.Button,
      filter: (i) => i.user.id === interaction.user.id,
      time: CONSENT_SECONDS * 1000,
    })
    .catch(() => null);

  if (!press || press.customId === "chat_cancel") {
    await interaction.editReply({
      content: `${press ? "Cancelled" : "Timed out"}. Nothing was sent to Saku and nothing was logged.`,
      components: [],
    });
    return false;
  }

  await press.deferUpdate();
  await userSchema.updateOne({ _id: interaction.user.id }, { $set: { chatLogAcknowledged: true } }, { upsert: true });
  await interaction.editReply({ content: `Thanks! Asking Saku now… ${EMOJIS.SAKU}`, components: [] });
  return true;
}

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

module.exports = {
  data: new SlashCommandBuilder()
    .setName("chat")
    .setDescription("Chat with Saku AI about scores, rankings or MapleStory (your chats are logged to the server log)")
    .addStringOption((option) =>
      option.setName("message").setDescription("What do you want to say to Saku?").setRequired(true)
    )
    // Pinging Saku with a screenshot has always worked; /chat was the only way in that couldn't see one,
    // so asking about gear or a score screen privately meant describing it in words.
    .addAttachmentOption((option) =>
      option.setName("image").setDescription("A screenshot for Saku to look at (gear, a boss drop, a score screen)")
    ),

  async execute(interaction) {
    if (!canChat(interaction.member, interaction.user.id)) {
      return interaction.reply({ content: NOT_MEMBER_NOTICE, flags: MessageFlags.Ephemeral });
    }

    if (onCooldown(interaction.user.id)) {
      return interaction.reply({
        content: `Slow down. Give Saku a few seconds to think! ${EMOJIS.SAKU}`,
        flags: MessageFlags.Ephemeral,
      });
    }

    const message = interaction.options.getString("message");
    const attachment = interaction.options.getAttachment("image");

    // Rejected up front rather than dropped quietly: collectImages filters out anything it can't read,
    // and without this a PDF or a video came back as an answer that ignored the attachment entirely.
    if (attachment && !String(attachment.contentType).startsWith("image/")) {
      return replyError(interaction, "Error - That attachment isn't an image Saku can look at");
    }

    // Deferred before startTurn, which can wait on the database: Discord drops an interaction that is not
    // answered within three seconds. The deferral is private, so a refusal edited into it stays private.
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const gate = await startTurn(interaction.user.id, interaction.client);
    if (gate.notice) return interaction.editReply({ content: gate.notice });

    try {
      // Asked after the gate, so someone already at the daily limit is not asked to agree to a chat that
      // would then be refused, and the gate stays held while the prompt is open.
      const stored = await userSchema.findById(interaction.user.id, "chatLogAcknowledged").lean();
      if (!stored?.chatLogAcknowledged && !(await askToLog(interaction))) return;

      const username = interaction.member?.displayName || interaction.user.username;
      const images = attachment ? await collectImages(imagesIn({ attachments: [attachment] })) : [];
      const reply = await askSaku({
        userId: interaction.user.id,
        username,
        message,
        images,
        isBee: isBee(interaction.member, interaction.user.id),
        isPrivate: true, // /chat is ephemeral
        channel: interaction.channel,
        guild: interaction.guild,
      });

      // Shrink the echo of their own question rather than the answer they asked for.
      const room = Math.max(2000 - reply.length - 14, 40);
      const shown = message.length > room ? `${message.slice(0, room)}…` : message;
      let out = `**You:** ${shown}\n\n${reply}`;
      if (out.length > 2000) out = out.slice(0, 2000);

      await interaction.editReply({ content: out, allowedMentions: { parse: [] }, flags: MessageFlags.SuppressEmbeds });

      // The answer is already in front of them; a log that failed must not turn a finished chat into an
      // error.
      await logExchange(interaction, message, reply, attachment).catch((err) =>
        log.error("CHAT", "/chat could not log the exchange", err?.message ?? err)
      );
    } catch (err) {
      log.error("CHAT", "/chat failed", err);
      // Guarded: if the failure was the interaction itself timing out, the edit throws too, and that
      // second throw is what actually reached the console as an unhandled rejection.
      await replyError(interaction, "Error - Saku's brain short-circuited. Try again in a moment.").catch(() => {});
    } finally {
      gate.release();
    }
  },
};

const {
  SlashCommandBuilder,
  MessageFlags,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ComponentType,
} = require("discord.js");
const { askSaku, isBee, canChat, collectImages, onCooldown, NOT_MEMBER_NOTICE } = require("../../features/chat/index.js");
const userSchema = require("../../schemas/userSchema.js");
const { CHANNELS } = require("../../config/ids.js");
const { log } = require("../../lib/log.js");

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
// The reply is ephemeral, so the exchange is written to the server log instead of being visible where
// it happened. Because that is not something a private-looking command should start doing unannounced,
// the first use asks first and the answer is kept on the user document.

const CONSENT_NOTICE = `Before your first chat: **\`/chat\` is logged,** even though the reply here is only visible to you.

Confirm to send this message to Saku. You will only be asked once.`;

// Discord caps an embed field value at 1024 characters, and the whole embed at 6000. The exchange is
// quoted rather than summarised, so an overlong one is cut with a marker instead of throwing the log
// entry away. "—" stands in for an empty side, which an embed field rejects outright.
const FIELD_CAP = 1024;
const fit = (text) => {
  const trimmed = String(text ?? "").trim() || "—";
  return trimmed.length > FIELD_CAP ? `${trimmed.slice(0, FIELD_CAP - 1)}…` : trimmed;
};

async function logExchange(interaction, question, answer, attachment) {
  const channel = await interaction.client.channels.fetch(CHANNELS.MEMBER_LOG).catch(() => null);
  if (!channel) return;

  const where = [`${interaction.user} in <#${interaction.channelId}>`];
  if (attachment) where.push(`**Image:** [${attachment.name}](${attachment.url})`);

  const embed = new EmbedBuilder()
    .setColor(0xffc3c5)
    .setAuthor({
      name: interaction.member?.displayName ?? interaction.user.username,
      iconURL: interaction.user.displayAvatarURL(),
    })
    .setTitle("Saku chat")
    .setDescription(where.join("\n"))
    .addFields({ name: "Asked", value: fit(question) }, { name: "Saku said", value: fit(answer) })
    .setTimestamp()
    .setFooter({ text: `ID: ${interaction.user.id}` });

  await channel.send({ embeds: [embed] });
}

// Asks for the one-time acknowledgement. On Confirm it persists the answer and leaves the interaction
// replied-to, so the caller carries on editing that same reply exactly as it would after a defer.
// Returns false on Cancel and on timeout, in which case nothing is asked of the model.
async function askToLog(interaction) {
  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId("chat_confirm").setLabel("Confirm").setStyle(ButtonStyle.Success),
    new ButtonBuilder().setCustomId("chat_cancel").setLabel("Cancel").setStyle(ButtonStyle.Secondary)
  );

  await interaction.reply({ content: CONSENT_NOTICE, components: [row], flags: MessageFlags.Ephemeral });
  const prompt = await interaction.fetchReply();
  const press = await prompt
    .awaitMessageComponent({
      componentType: ComponentType.Button,
      filter: (i) => i.user.id === interaction.user.id,
      time: 60000,
    })
    .catch(() => null);

  if (!press || press.customId === "chat_cancel") {
    await interaction.editReply({
      content: press
        ? "Cancelled — nothing was sent to Saku and nothing was logged."
        : "Timed out — nothing was sent to Saku and nothing was logged.",
      components: [],
    });
    return false;
  }

  await press.deferUpdate();
  await userSchema.findOneAndUpdate(
    { _id: interaction.user.id },
    { _id: interaction.user.id, chatLogAcknowledged: true },
    { upsert: true }
  );
  await interaction.editReply({ content: "Thanks — asking Saku now...", components: [] });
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
        content: "Slow down — give Saku a few seconds to think! 🐝",
        flags: MessageFlags.Ephemeral,
      });
    }

    const message = interaction.options.getString("message");
    const attachment = interaction.options.getAttachment("image");

    // Rejected up front rather than dropped quietly: collectImages filters out anything it can't read,
    // and without this a PDF or a video came back as an answer that ignored the attachment entirely.
    if (attachment && !String(attachment.contentType).startsWith("image/")) {
      return interaction.reply({
        content: "Error - That attachment isn't an image Saku can look at",
        flags: MessageFlags.Ephemeral,
      });
    }

    const stored = await userSchema.findById(interaction.user.id, "chatLogAcknowledged").lean();
    if (stored?.chatLogAcknowledged) {
      await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    } else if (!(await askToLog(interaction))) {
      return;
    }

    try {
      const username = interaction.member?.displayName || interaction.user.username;
      const images = attachment ? await collectImages([attachment]) : [];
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

      // The answer they asked for is already in front of them; a log that failed must not turn a
      // finished chat into an error.
      await logExchange(interaction, message, reply, attachment).catch((err) =>
        log.error("CHAT", "Could not log the exchange", err)
      );
    } catch (err) {
      log.error("CHAT", "/chat failed", err);
      // Guarded: if the failure was the interaction itself timing out, the edit throws too, and that
      // second throw is what actually reached the console as an unhandled rejection.
      await interaction.editReply("Error - Saku's brain short-circuited. Try again in a moment.").catch(() => {});
    }
  },
};

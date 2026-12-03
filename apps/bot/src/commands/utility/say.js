const { SlashCommandBuilder, ChannelType, MessageFlags, PermissionFlagsBits } = require("discord.js");
const actionLogSchema = require("../../schemas/actionLogSchema.js");
const { replyError } = require("../../lib/replies.js");
const { log } = require("../../lib/log.js");

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

// Saku can post where the bee cannot, so the bee's own permissions in the target decide (decision 16).
// Returns why the post is refused, or null when the bee could have posted it themselves.
async function refusalFor(channel, member) {
  const permissions = member ? channel.permissionsFor(member) : null;
  if (!permissions) return "I couldn't read your permissions there, so I didn't post.";
  if (!permissions.has(PermissionFlagsBits.ViewChannel)) return `You can't see ${channel.toString()}, so I didn't post there.`;

  if (channel.isThread?.()) {
    if (!permissions.has(PermissionFlagsBits.SendMessagesInThreads)) {
      return `You can't send messages in ${channel.toString()}, so I didn't post there.`;
    }
    const manages = permissions.has(PermissionFlagsBits.ManageThreads);
    if (channel.locked && !manages) return `${channel.toString()} is locked, so I didn't post there.`;
    if (channel.type === ChannelType.PrivateThread && !manages) {
      const joined = await channel.members.fetch(member.id).catch(() => null);
      if (!joined) return `You aren't in the private thread ${channel.toString()}, so I didn't post there.`;
    }
    return null;
  }

  if (!permissions.has(PermissionFlagsBits.SendMessages)) {
    return `You can't send messages in ${channel.toString()}, so I didn't post there.`;
  }
  return null;
}

// Users still ping; a role pings only when anyone may mention it. A role that isn't mentionable stays in
// the text but pings nobody. @everyone and @here never ping.
function allowedMentionsFor(message, guild) {
  const ids = [...new Set([...message.matchAll(/<@&(\d+)>/g)].map((match) => match[1]))];
  const roles = ids.filter((id) => guild?.roles.cache.get(id)?.mentionable).slice(0, 100);
  return { parse: ["users"], roles };
}

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

module.exports = {
  tier: "bee",
  data: new SlashCommandBuilder()
    .setName("say")
    .setDescription("[BEE] Have Saku relay a message for you in the specified channel")
    .addStringOption((option) =>
      option.setName("message").setDescription("The message you would like Saku to send").setRequired(true)
    )
    .addChannelOption((option) =>
      option
        .setName("channel")
        .setDescription("The channel or thread to send the message in")
        .addChannelTypes(
          ChannelType.GuildText,
          ChannelType.PublicThread,
          ChannelType.PrivateThread,
          ChannelType.AnnouncementThread
        )
        .setRequired(true)
    ),

  // ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

  async execute(interaction) {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    // Parse the command arguments
    const message = interaction.options.getString("message");
    const channel = interaction.options.getChannel("channel");

    const refused = await refusalFor(channel, interaction.member);
    if (refused) {
      await interaction.editReply({ content: refused });
      return;
    }

    // Handle responses, in the specified channel
    try {
      await channel.send({ content: message, allowedMentions: allowedMentionsFor(message, interaction.guild) });

      // Recorded like every other Bee action. This is the one command that puts words in Saku's own
      // voice, so who put them there matters more here than anywhere, and it was the only Bee command
      // leaving no trace at all.
      await actionLogSchema
        .create({
          action: "Say",
          target: `#${channel.name}`,
          details: `Relayed a message in #${channel.name} | Message: ${message}`,
          category: "create",
          actorId: interaction.user.id,
        })
        // A failed log must not report the message as failed, because it did send.
        .catch((error) => log.error("CMD", "Could not record /say", error?.message ?? error));

      await interaction.editReply({ content: `Sent the message in ${channel.toString()}` });
    } catch (error) {
      // The old version swallowed this entirely, so a permission problem in the target channel looked
      // identical to a message Discord rejected.
      log.error("CMD", "/say could not send", error?.message ?? error);
      await replyError(interaction, "Error - Message could not be sent")
        .catch(() => {});
    }
  },

  refusalFor,
  allowedMentionsFor,
};

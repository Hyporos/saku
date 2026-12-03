const { Events, EmbedBuilder } = require("discord.js");
const dayjs = require("dayjs");
const relativeTime = require("dayjs/plugin/relativeTime");
dayjs.extend(relativeTime);
const { CHANNELS } = require("../config/ids.js");
const { log } = require("../lib/log.js");
const { SUCCESS } = require("../config/brand.js");

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

module.exports = {
  name: Events.GuildMemberAdd,
  async execute(member, client) {
    // Fetch the channels to send welcome messages to
    const welcomeChannel = await member.guild.channels.fetch(CHANNELS.INTRODUCTIONS).catch(() => null);
    const logChannel = await member.guild.channels.fetch(CHANNELS.MEMBER_LOG).catch(() => null);

    // Create the welcome message
    const welcomeMessage = `${member.user} Welcome to Saku's Discord server! Change your nickname to Preferred Name (IGN).

Then comment: Preferred Name / IGN / Reason for joining (e.g. new member, bossing with miche, guest of miche, emotes only)`;

    // Create the log embed
    const createdAt = dayjs().from(dayjs(member.user.createdAt), true);
    const memberCount = member.guild.members.cache.filter(
      (member) => !member.user.bot
    ).size;

    const embed = new EmbedBuilder()
      .setColor(SUCCESS)
      .setAuthor({
        name: `${member.user.username}`,
        iconURL: `${member.displayAvatarURL()}`,
      })
      .setTitle("Member joined")
      .setDescription(
        `${member.user}\nDiscord member for ${createdAt}\n**Member Count:** ${memberCount}`
      )
      .setTimestamp()
      .setFooter({
        text: `ID: ${member.id}`,
      });

    // Handle responses
    await welcomeChannel?.send(welcomeMessage).catch((error) => log.error("MEMBER", "Could not welcome a new member", error?.message ?? error));
    await logChannel?.send({ embeds: [embed] }).catch((error) => log.error("MEMBER", "Could not log a join", error?.message ?? error));
    log.info("MEMBER", `${member.user.username} joined (${memberCount} members)`);
  },
};

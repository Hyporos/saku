const { Events, EmbedBuilder } = require("discord.js");
const dayjs = require("dayjs");
const relativeTime = require("dayjs/plugin/relativeTime");
dayjs.extend(relativeTime);
const { CHANNELS } = require("../config/ids.js");

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

module.exports = {
  name: Events.GuildMemberRemove,
  async execute(member) {
    // Fetch the channels to log messages to
    const logChannel = await member.guild.channels.fetch(CHANNELS.MEMBER_LOG).catch(() => null);
    if (!logChannel) return;

    // Fetch the roles that the user had
    function getMemberRoles() {
      const roles = member.roles.cache;
      const roleNames = ["Friends", "Member", "Alliance", "Legacy"];

      for (const roleName of roleNames) {
        const foundRole = roles.find((role) => role.name === roleName);
        if (foundRole) {
          return roleName;
        }
      }

      return "None";
    }

    // Create the log embed
    const joinedAt = dayjs().from(dayjs(member.joinedAt), true);

    const log = new EmbedBuilder()
      .setColor(0xff8585)
      .setAuthor({
        name: `${member.user.username}`,
        iconURL: `${member.displayAvatarURL()}`,
      })
      .setTitle("Member left")
      .setDescription(
        `${
          member.user
        }\nSaku member for ${joinedAt}\n**Role:** ${getMemberRoles()}`
      )
      .setTimestamp()
      .setFooter({
        text: `ID: ${member.id}`,
      });

    // Handle responses
    await logChannel.send({ embeds: [log] });
  },
};

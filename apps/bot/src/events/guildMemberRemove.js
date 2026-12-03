const { Events, EmbedBuilder } = require("discord.js");
const dayjs = require("dayjs");
const relativeTime = require("dayjs/plugin/relativeTime");
dayjs.extend(relativeTime);
const { CHANNELS } = require("../config/ids.js");
const { log } = require("../lib/log.js");

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

module.exports = {
  name: Events.GuildMemberRemove,
  async execute(member) {
    // Fetch the channels to log messages to
    const logChannel = member.guild.channels.cache.get(CHANNELS.MEMBER_LOG);
    await logChannel.fetch();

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

    const embed = new EmbedBuilder()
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
    logChannel.send({ embeds: [embed] });
    log.info("MEMBER", `${member.user.username} left after ${joinedAt}`);
  },
};

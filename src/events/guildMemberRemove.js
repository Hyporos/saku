const { Events, EmbedBuilder } = require("discord.js");
const dayjs = require("dayjs");
const relativeTime = require("dayjs/plugin/relativeTime");
dayjs.extend(relativeTime);
const { CHANNELS, ROLES } = require("../config/ids.js");
const { log } = require("../lib/log.js");
const { DANGER } = require("../config/brand.js");

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

module.exports = {
  name: Events.GuildMemberRemove,
  async execute(member) {
    // Fetch the channels to log messages to
    const logChannel = await member.guild.channels.fetch(CHANNELS.MEMBER_LOG).catch(() => null);
    if (!logChannel) return;

    // The first of these roles the member had, by id so a renamed role is still found. Alliance and
    // Legacy have no id in config/ids.js yet, so those two are still matched by name.
    function getMemberRoles() {
      const roles = member.roles.cache;
      for (const id of [ROLES.FRIEND, ROLES.MEMBER]) {
        const role = roles.get(id);
        if (role) return role.name;
      }
      for (const name of ["Alliance", "Legacy"]) {
        if (roles.some((role) => role.name === name)) return name;
      }
      return "None";
    }

    // A member that left while out of the cache arrives partial, with no join date.
    const tenure = member.joinedAt ? `Saku member for ${dayjs().from(dayjs(member.joinedAt), true)}` : "Join date unknown";

    const embed = new EmbedBuilder()
      .setColor(DANGER)
      .setAuthor({
        name: `${member.user.username}`,
        iconURL: `${member.displayAvatarURL()}`,
      })
      .setTitle("Member left")
      .setDescription(
        `${
          member.user
        }\n${tenure}\n**Role:** ${getMemberRoles()}`
      )
      .setTimestamp()
      .setFooter({
        text: `ID: ${member.id}`,
      });

    // Handle responses
    await logChannel.send({ embeds: [embed] });
    log.info("MEMBER", `${member.user.username} left (${tenure})`);
  },
};

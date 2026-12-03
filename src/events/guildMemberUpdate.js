const { Events, EmbedBuilder } = require("discord.js");
const { CHANNELS } = require("../config/ids.js");
const { log } = require("../lib/log.js");
const { LAVENDER } = require("../config/brand.js");

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

module.exports = {
  name: Events.GuildMemberUpdate,
  async execute(oldMember, newMember) {
    // An uncached old member arrives as a partial with no nickname, which would log a false "added"
    if (oldMember.partial) return;

    // Only send a log if the user nickname was changed
    if (oldMember.nickname === newMember.nickname) return;

    // Fetch the channel to log messages to
    const logChannel = await oldMember.guild.channels.fetch(CHANNELS.MEMBER_LOG).catch(() => null);
    if (!logChannel) return;

    // Check if the user nickname was changed
    let event = "";

    if (!oldMember.nickname && newMember.nickname) {
      event = "Nickname added";
    } else if (oldMember.nickname && !newMember.nickname) {
      event = "Nickname removed";
    } else {
      event = "Nickname changed";
    }

    // Create the log embed
    const embed = new EmbedBuilder()
      .setColor(LAVENDER)
      .setAuthor({
        name: `${newMember.user.username}`,
        iconURL: `${newMember.displayAvatarURL()}`,
      })
      .setTitle(event)
      .setDescription(
        `**Before:** ${
          oldMember.nickname ?? oldMember.user.username
        }\n**After:** ${newMember.nickname ?? newMember.user.username}`
      )
      .setTimestamp()
      .setFooter({
        text: `ID: ${newMember.id}`,
      });

    // Handle responses
    await logChannel.send({ embeds: [embed] });
    log.info(
      "MEMBER",
      `${newMember.user.username}: ${event.toLowerCase()}, ${oldMember.nickname ?? oldMember.user.username} -> ${newMember.nickname ?? newMember.user.username}`
    );
  },
};

const { SlashCommandBuilder, EmbedBuilder, ComponentType, MessageFlags } = require("discord.js");
const eventSchema = require("../../schemas/eventSchema.js");
const { CHANNELS, EMOJIS, isBee } = require("../../config/ids.js");
const { ACCENT, SAKU_ICON } = require("../../config/brand.js");
const { createPaginationRow, nextPage } = require("../../lib/pagination.js");

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
// All four subcommands live here. They used to be sibling files, which the command loader reads as
// commands in their own right — with no `data` export each one failed that check and logged a warning
// on every boot, in index.js, deploy-commands.js and /reload alike.

// The only two channels /event works in.
const ALLOWED_CHANNELS = [CHANNELS.EVENT, CHANNELS.REMINDERS_SCAN];

const PAGE_SIZE = 10;
const PODIUM = 3;
const MEDALS = ["🥇", "🥈", "🥉"];

// ⎯⎯ /event add ⎯⎯ //

async function add(interaction) {
  const count = interaction.options.getInteger("count");
  const targetUser = interaction.options.getUser("user") || interaction.user;
  const isSelf = targetUser.id === interaction.user.id;

  // Adding to someone else's total is a bee action. This used to test the bee role alone, so the
  // owner was refused unless they happened to hold it too.
  if (!isSelf && !isBee(interaction.member, interaction.user.id)) {
    return interaction.reply({
      content: "Error - You do not have permission to add mob count for other users",
      flags: MessageFlags.Ephemeral,
    });
  }

  // One atomic write: reading, adding and saving lost one of two adds that landed together.
  const user = await eventSchema.findByIdAndUpdate(targetUser.id, { $inc: { mobcount: count } }, { upsert: true, new: true });

  const total = user.mobcount.toLocaleString();
  await interaction.reply(
    isSelf
      ? `Added ${count.toLocaleString()} mobs. You now have ${total}`
      : `Added ${count.toLocaleString()} mobs to <@${targetUser.id}>. They now have ${total}`
  );
}

// ⎯⎯ /event subtract ⎯⎯ //

async function subtract(interaction) {
  const targetUser = interaction.options.getUser("user");
  const count = interaction.options.getInteger("count");

  if (!targetUser) {
    return interaction.reply("Error - Please specify a valid user");
  }

  // Floored at zero: subtracting more than someone has should empty their count, not owe them mobs.
  // A pipeline update so the floor is applied in the same atomic write as the subtraction.
  const user = await eventSchema.findByIdAndUpdate(
    targetUser.id,
    [{ $set: { mobcount: { $max: [0, { $subtract: ["$mobcount", count] }] } } }],
    { new: true }
  );
  if (!user) {
    return interaction.reply("Error - User not found in the event database");
  }

  await interaction.reply(
    `Subtracted ${count.toLocaleString()} mobs from <@${targetUser.id}>. They now have ${user.mobcount.toLocaleString()}`
  );
}

// ⎯⎯ /event mobcount ⎯⎯ //

async function mobcount(interaction) {
  const targetUser = interaction.options.getUser("user") || interaction.user;

  const user = await eventSchema.findById(targetUser.id);
  if (!user) {
    return interaction.reply({
      content: `Hmmm... <@${targetUser.id}> hasn't logged any mob kills yet.`,
      allowedMentions: { users: [] },
    });
  }

  const total = user.mobcount.toLocaleString();
  // Compared by id, not by object identity — `targetUser === interaction.user` was false even when
  // they were the same person, because getUser returns its own instance.
  if (targetUser.id === interaction.user.id) {
    return interaction.reply(`You've hunted a total of ${total} mobs since the start of this event.`);
  }
  await interaction.reply({
    content: `<@${targetUser.id}> has hunted a total of ${total} mobs since the start of this event.`,
    allowedMentions: { users: [] },
  });
}

// ⎯⎯ /event leaderboard ⎯⎯ //

async function leaderboard(interaction) {
  await interaction.deferReply();

  let users = await eventSchema.find({}, { _id: 1, mobcount: 1 }).lean();
  users = users.filter((u) => (u.mobcount || 0) > 0);

  if (!users.length) {
    return interaction.editReply("-# No mob counts submitted yet.");
  }

  users.sort((a, b) => (b.mobcount || 0) - (a.mobcount || 0));
  users.forEach((u, i) => (u.rank = i + 1));

  let page = 1;
  const maxPage = Math.max(1, Math.ceil(users.length / PAGE_SIZE));

  async function resolveNames(list) {
    for (const entry of list) {
      const member = await interaction.guild.members.fetch(entry._id).catch(() => null);
      entry.display = member ? member.displayName : entry._id;
    }
  }

  // The same rows as /rankings: medals for the top three, then `#N`, a bold count and the star after
  // your own name.
  function format(list) {
    return list
      .map((e) => {
        const count = `**${(e.mobcount || 0).toLocaleString()}**`;
        const you = e._id === interaction.user.id ? ` ${EMOJIS.STAR}` : "";
        return e.rank <= PODIUM
          ? `${MEDALS[e.rank - 1]} **${e.display}** · ${count}${you}`
          : `\`#${e.rank}\` ${e.display} · ${count}${you}`;
      })
      .join("\n");
  }

  async function buildEmbed(p) {
    const start = (p - 1) * PAGE_SIZE;
    const pageData = users.slice(start, start + PAGE_SIZE);
    await resolveNames(pageData);
    return new EmbedBuilder()
      .setColor(ACCENT)
      .setAuthor({ name: "Event Leaderboard (Mob Count)" })
      .setDescription(format(pageData))
      .setFooter({ text: `Participants: ${users.length}`, iconURL: SAKU_ICON });
  }

  const makeRow = (disabled = false) => createPaginationRow(page, maxPage, { pageButton: "label", disabled });

  const message = await interaction.editReply({
    embeds: [await buildEmbed(page)],
    components: [makeRow()],
  });

  if (maxPage === 1) return;

  const collector = message.createMessageComponentCollector({
    componentType: ComponentType.Button,
    idle: 120000,
    filter: (i) => i.user.id === interaction.user.id,
  });

  collector.on("collect", async (i) => {
    page = nextPage(i.customId, page, maxPage);

    // Deferred first: resolving ten members can outlast the three seconds `update` allows.
    try {
      await i.deferUpdate();
      await interaction.editReply({ embeds: [await buildEmbed(page)], components: [makeRow()] });
    } catch (error) {
      console.error("Error - /event leaderboard page change failed:", error?.message ?? error);
    }
  });

  collector.on("end", async () => {
    await interaction.editReply({ components: [makeRow(true)] }).catch(() => {});
  });
}

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

const SUBCOMMANDS = { add, subtract, mobcount, leaderboard };

module.exports = {
  // Only this subcommand is restricted; the rest of /event is open to everyone.
  tiers: { subtract: "bee" },
  data: new SlashCommandBuilder()
    .setName("event")
    .setDescription("Saku Event Commands")
    .addSubcommand((subcommand) =>
      subcommand
        .setName("add")
        .setDescription("Log the number of mobs you've hunted")
        .addIntegerOption((option) =>
          option.setName("count").setDescription("Mob count to add").setRequired(true).setMinValue(1)
        )
        .addUserOption((option) =>
          option
            .setName("user")
            .setDescription("[BEE] The user you wish to add mob count to")
            .setRequired(false)
        )
    )
    .addSubcommand((subcommand) =>
      subcommand
        .setName("subtract")
        .setDescription("[BEE] Subtract mob count from a user's total")
        .addIntegerOption((option) =>
          option.setName("count").setDescription("Mob count to subtract").setRequired(true).setMinValue(1)
        )
        .addUserOption((option) =>
          option
            .setName("user")
            .setDescription("The user you wish to subtract mob count from")
            .setRequired(true)
        )
    )
    .addSubcommand((subcommand) =>
      subcommand
        .setName("mobcount")
        .setDescription("View the amount of mobs you've hunted this event")
        .addUserOption((option) =>
          option
            .setName("user")
            .setDescription("The user's mob count you wish to view")
            .setRequired(false)
        )
    )
    .addSubcommand((subcommand) =>
      subcommand.setName("leaderboard").setDescription("View the mob count leaderboard")
    ),

  async execute(interaction) {
    if (!ALLOWED_CHANNELS.includes(interaction.channelId)) {
      return interaction.reply({
        content: "Error - You can only use this command in the designated event channels",
        flags: MessageFlags.Ephemeral,
      });
    }

    try {
      await SUBCOMMANDS[interaction.options.getSubcommand()](interaction);
    } catch (error) {
      console.error("Error - /event failed:", error);
      // Only reply if nothing has been sent yet: /event leaderboard defers, and replying to a
      // deferred interaction throws a second error on top of the first.
      const notice = "Error - Could not execute event command";
      if (interaction.deferred || interaction.replied) {
        await interaction.editReply(notice).catch(() => {});
      } else {
        await interaction.reply({ content: notice, flags: MessageFlags.Ephemeral }).catch(() => {});
      }
    }
  },
};

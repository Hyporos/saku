const { SlashCommandBuilder, EmbedBuilder, ComponentType } = require("discord.js");
const { getAllCharacters } = require("../../domain/culvert/utils.js");
const { DANGER, SAKU_ICON } = require("../../config/brand.js");
const { createPaginationRow, nextPage } = require("../../lib/pagination.js");

const PAGE_SIZE = 8;

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

module.exports = {
  tier: "bee",
  culvert: true,
  data: new SlashCommandBuilder()
    .setName("wos")
    .setDescription("[BEE] View the wall of shame")
    .addIntegerOption((option) =>
      option
        .setName("participation_rate")
        .setDescription("The minimum participation rate percentage")
        .setRequired(true)
    ),

  // ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

  async execute(interaction) {
    const participationRateOption = interaction.options.getInteger("participation_rate") || 0;

    // Command may take longer to execute. Defer the initial reply.
    await interaction.deferReply();

    const characterList = await getAllCharacters();

    // Characters whose participation rate is the same as or lower than the one asked for
    const shameList = characterList.reduce((list, character) => {
      const totalScores = character.scores.length;
      const missedScores = character.scores.filter((scoreInput) => scoreInput.score === 0).length;
      const submissionRate = ((totalScores - missedScores) / totalScores) * 100;

      if (submissionRate <= participationRateOption) {
        list.push({
          name: character.name,
          totalScores,
          submittedScores: totalScores - missedScores,
          rate: Math.round(submissionRate),
        });
      }
      return list;
    }, []);

    // Ascending by rate, then by how many weeks they have had; NaN rates go last
    shameList.sort((a, b) => {
      if (isNaN(a.rate)) return 1;
      if (isNaN(b.rate)) return -1;
      return a.rate - b.rate || a.totalScores - b.totalScores;
    });
    shameList.forEach((character, index) => {
      character.placement = index + 1;
    });

    let page = 1;
    const maxPage = Math.max(1, Math.ceil(shameList.length / PAGE_SIZE));

    // The same rows as the other boards: `#N` in code font and the count in bold. No medals: a medal
    // beside the lowest participation would read as a prize.
    function getParticipationRankings() {
      const rows = shameList.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
      if (!rows.length) return "-# Nobody is under the rate.";
      return rows
        .map((c) => `\`#${c.placement}\` ${c.name} · **${c.submittedScores}/${c.totalScores}** (${c.rate}%)`)
        .join("\n");
    }

    const createWosEmbed = () =>
      new EmbedBuilder()
        .setColor(DANGER)
        .addFields({ name: "Wall of Shame", value: getParticipationRankings(), inline: false })
        .setFooter({ text: `Page ${page}/${maxPage} • Minimum rate of ${participationRateOption}%`, iconURL: SAKU_ICON });

    const response = await interaction.editReply({
      embeds: [createWosEmbed()],
      components: [createPaginationRow(page, maxPage)],
    });

    const collector = response.createMessageComponentCollector({
      componentType: ComponentType.Button,
      filter: (i) => i.user.id === interaction.user.id, // Only allow the initiator of the command to use the buttons
      idle: 120000, // After 2 minutes, turn off the buttons
      time: 14 * 60 * 1000, // the token, and with it the end handler, dies at 15 minutes
    });

    collector.on("collect", async (i) => {
      page = nextPage(i.customId, page, maxPage);
      await i.deferUpdate();
      await i.editReply({ embeds: [createWosEmbed()], components: [createPaginationRow(page, maxPage)] });
    });

    // Greyed out in place once the panel expires
    collector.on("end", async () => {
      await interaction
        .editReply({ embeds: [createWosEmbed()], components: [createPaginationRow(page, maxPage, { disabled: true })] })
        .catch(() => {});
    });
  },
};

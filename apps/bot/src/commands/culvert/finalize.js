const { SlashCommandBuilder, AttachmentBuilder } = require("discord.js");
const { getResetDates, formatWeek } = require("../../domain/culvert/utils.js");
const { finalizeWeek } = require("../../domain/culvert/finalize.js");
const { logAction } = require("../../lib/actionLog.js");
const { replyError } = require("../../lib/replies.js");
const { log } = require("../../lib/log.js");

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

module.exports = {
  tier: "bee",
  culvert: true,
  data: new SlashCommandBuilder()
    .setName("finalize")
    .setDescription("[BEE] Finalize the scores for the given week")
    .addStringOption((option) =>
      option
        .setName("week")
        .setDescription("The week to be checked")
        .setRequired(true)
        .addChoices(
          { name: "This week", value: "this_week" },
          { name: "Last week", value: "last_week" }
        )
    )
    .addBooleanOption((option) =>
      option
        .setName("override")
        .setDescription(
          "Ignore unsubmittied scores and proceed with finalization"
        )
    ),

  async execute(interaction) {
    // Command may take longer to execute. Defer the initial reply.
    await interaction.deferReply();

    const weekOption = interaction.options.getString("week");
    const overrideOption = interaction.options.getBoolean("override") || false;

    const { reset, lastReset } = getResetDates();
    const week = weekOption === "this_week" ? reset : lastReset;

    // The roster backup goes with the reply as a file.
    let attachment = null;
    const backup = async (data) => {
      const name = `saku_culvert_${week}_${Date.now()}.json`;
      attachment = new AttachmentBuilder(Buffer.from(JSON.stringify(data, null, 2), "utf-8"), { name });
      return name;
    };

    let result;
    try {
      result = await finalizeWeek(week, {
        override: overrideOption,
        backup,
        log: (entry) => logAction({ ...entry, actorId: String(interaction.user.id) }),
      });
    } catch (error) {
      log.error("CULVERT", "/finalize failed", error);
      return replyError(interaction, "Error - Could not finalize the week. Try again");
    }

    if (!result.finalized) {
      return replyError(interaction,
        `Error - The following characters have unsubmitted scores for the week of **${formatWeek(week)}**: \n\n${result.missed.join(", ")}\n\nIf needed, use the optional parameter to override this step`
      );
    }

    await interaction.followUp({
      content: `${
        result.missed.length !== 0 ? `Submitted **${result.submitted}/${result.total}** scores` : "Submitted every score"
      } for the week of **${formatWeek(week)}**${result.overrideUsed ? " *(override used)*" : ""}\n\nJSON backup data:`,
      files: [attachment],
    });
  },
};

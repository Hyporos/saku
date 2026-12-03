const { SlashCommandBuilder } = require("discord.js");
const culvertSchema = require("../../schemas/culvertSchema.js");
const exceptionSchema = require("../../schemas/exceptionSchema.js");
const { nameMatch } = require("../../domain/culvert/utils.js");
const { clearScanCache } = require("../../api/scanCache.js");
const { logAction } = require("../../lib/actionLog.js");
const { replyError } = require("../../lib/replies.js");

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

module.exports = {
  tier: "bee",
  culvert: true,
  data: new SlashCommandBuilder()
    .setName("exception")
    .setDescription("[BEE] Add a character exception to /scan")
    .addStringOption((option) =>
      option
        .setName("name")
        .setDescription("The name of the character")
        .setRequired(true)
    )
    .addStringOption((option) =>
      option
        .setName("exception")
        .setDescription(
          "The alternative name, which is being incorrectly scanned"
        )
        .setRequired(true)
    ),

  // ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

  async execute(interaction) {
    // The lookups below can outlast Discord's 3 seconds; an error clears this public placeholder (replyError).
    await interaction.deferReply();

    // Parse the command arguments
    const nameOption = interaction.options.getString("name");
    const exceptionOption = interaction.options.getString("exception");

    // A mapping to a name nobody has sends the row nowhere, and the scan still reports it not found
    // with no hint why. Stored with the character's real casing.
    const owner = await culvertSchema.findOne({ "characters.name": nameMatch(nameOption) }, { "characters.$": 1 }).lean();
    const linkedName = owner?.characters?.[0]?.name;
    if (!linkedName) {
      return replyError(interaction, `Error - The character **${nameOption}** is not linked to any user`);
    }

    // Older records were stored as typed, so compare keys rather than query the raw text.
    const key = exceptionSchema.toKey(exceptionOption);
    const existing = await exceptionSchema.find({}, { exception: 1 }).lean();
    const exceptionExists = existing.some((e) => exceptionSchema.toKey(e.exception) === key);

    if (exceptionExists) {
      return replyError(interaction,
        `Error - The exception **${exceptionOption}** has already been made`
      );
    }

    await exceptionSchema.create({ name: linkedName, exception: key });
    clearScanCache(); // the webapp scanner holds its own copy of the mappings

    await logAction({
      action: "Create Exception",
      target: linkedName,
      details: `Character: ${linkedName} | Exception: ${exceptionOption}`,
      category: "create",
      actorId: String(interaction.user.id),
    });

    await interaction.editReply(`Set **${exceptionOption}** as an exception for **${linkedName}**`);
  },
};

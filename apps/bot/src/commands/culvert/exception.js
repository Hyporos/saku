const { SlashCommandBuilder } = require("discord.js");
const exceptionSchema = require("../../schemas/exceptionSchema.js");
const actionLogSchema = require("../../schemas/actionLogSchema.js");
const { nameMatch } = require("../../domain/culvert/utils.js");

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
    // Discord closes the interaction after three seconds, and there are three database round trips
    // between here and the reply. It fits today because the collections are small; a slow moment
    // turns the whole command into "The application did not respond".
    await interaction.deferReply();

    // Parse the command arguments
    const nameOption = interaction.options.getString("name");
    const exceptionOption = interaction.options.getString("exception");

    // Check if the exception has already been made
    const exceptionExists = await exceptionSchema.exists({
      exception: nameMatch(exceptionOption),
    });

    if (exceptionExists) {
      return interaction.editReply(
        `Error - The exception **${exceptionOption}** has already been made`
      );
    }

    // Create an exception for the character
    await exceptionSchema.create({
      name: nameOption,
      exception: exceptionOption,
    });

    // Log the exception
    try {
      await actionLogSchema.create({
        action: "Create Exception",
        target: String(nameOption),
        details: `Character: ${nameOption} | Exception: ${exceptionOption}`,
        category: "create",
        actorId: String(interaction.user.id),
        timestamp: new Date(),
      });
    } catch {
      // Non-critical
    }

    // Handle responses
    await interaction.editReply(
      `**${exceptionOption}** has been set as an exception for **${nameOption}**`
    );
  },
};

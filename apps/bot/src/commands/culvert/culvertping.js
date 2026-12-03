const { SlashCommandBuilder, MessageFlags } = require("discord.js");
const culvertSchema = require("../../schemas/culvertSchema.js");
const { matchScannedName, displayScannedName, loadScanRoster } = require("../../domain/culvert/scanMatch.js");
const { readImage, fetchAttachment, attachmentProblem, CULVERTPING_PROMPT } = require("../../features/scan/ocr.js");
const { replyError } = require("../../lib/replies.js");
require("dotenv").config();
const { log } = require("../../lib/log.js");

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

module.exports = {
  tier: "bee",
  culvert: true,
  data: new SlashCommandBuilder()
    .setName("culvertping")
    .setDescription("[BEE] Create a pingable list of people who need to run culvert")
    .addAttachmentOption((option) =>
      option.setName("attach").setDescription("Image").setRequired(true)
    ),

  // ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

  async execute(interaction) {
    // Parse the command arguments
    const imageOption = interaction.options.getAttachment("attach");

    const problem = attachmentProblem(imageOption);
    if (problem) return interaction.reply({ content: problem, flags: MessageFlags.Ephemeral });

    // Command may take longer to execute. Defer the initial reply.
    await interaction.deferReply();

    // Immediately show progress
    await interaction.editReply("Preparing to analyze image…");

    // Read once, not once per scanned name.
    const [{ linkedNames, applyException, groups }, owners] = await Promise.all([
      loadScanRoster(),
      culvertSchema.find({}, { "characters.name": 1 }).lean(),
    ]);
    const ownerOf = new Map(
      owners.flatMap((owner) => (owner.characters ?? []).map((c) => [c.name.toLowerCase(), { discordId: String(owner._id), name: c.name }]))
    );

    await interaction.editReply("Analyzing image…");

    const image = await fetchAttachment(imageOption);

    let nameArray;

    try {
      const text = await readImage({ prompt: CULVERTPING_PROMPT, ...image });

      // Parse the AI response into an array of names
      nameArray = text.trim().split(/\r?\n/).filter(name => name.length > 0);

      await interaction.editReply("Processing names…");
    } catch (error) {
      log.error("SCAN", "OCR failed", error);
      return replyError(interaction, error.quotaExhausted ? error.message : "Error - Failed to analyze the image");
    }

    // Array to store users who need to run culvert
    const usersNeedingCulvert = [];
    const notFoundNames = [];

    // Process each scanned name
    for (const scannedName of nameArray) {
      const checkedName = applyException(scannedName);

      // Matching lives in domain/culvert/scanMatch.js, shared with /scan and the webapp's scanner
      // route. This command used to have its own copy that skipped the confusable-letter folding, so
      // a name /scan matched happily came back "could not be found" here.
      const { name: matchedName } = matchScannedName(checkedName, linkedNames, applyException, groups);

      const owner = matchedName ? ownerOf.get(matchedName.toLowerCase()) : null;

      if (owner) {
        // Check if we already have this user in the list (in case they have multiple characters)
        if (!usersNeedingCulvert.find((u) => u.discordId === owner.discordId)) {
          usersNeedingCulvert.push({ discordId: owner.discordId, characterName: owner.name });
        }
      } else {
        // Character not found in database
        notFoundNames.push(displayScannedName(checkedName));
      }
    }

    // Build the response message
    let pings = "";
    
    // Ping each user
    for (const user of usersNeedingCulvert) {
      pings += `<@${user.discordId}> `;
    }

    let response = "People who still need to run culvert\n```\n" + pings + "\n```";

    // Add list of names that couldn't be found
    if (notFoundNames.length > 0) {
      response += "\n\nThe following characters could not be found:\n";
      for (const name of notFoundNames) {
        response += `- **${name}**\n`;
      }
    }

    // Discord caps a message at 2000 characters; a long not-found list used to make the edit throw and
    // leave the progress text up.
    await interaction.editReply(response.slice(0, 2000));
    for (let i = 2000; i < response.length; i += 2000) {
      await interaction.followUp(response.slice(i, i + 2000));
    }
  },
};

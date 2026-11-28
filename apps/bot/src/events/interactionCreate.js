const { Events, MessageFlags } = require("discord.js");
const { buildChecklistMessage, parseCompletionsFromMessage } = require("../scheduling/checklist.js");
const { ROLES, isBee, isOwner } = require("../config/ids.js");

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

const FAILED = "Error - Something went wrong running this command. Please try again.";

// Access comes off the command module itself (`tier`, `tiers`, `culvert`), not from lists kept here.
// Those lists had to be edited whenever a command was added, renamed or merged, and forgetting meant a
// bee command silently became public with nothing to catch it.
const tierOf = (command, subcommand = null) => (subcommand && command.tiers?.[subcommand]) || command.tier || "public";

/**
 * Why this interaction may not run this command, or null when it may.
 *
 * Commands are registered globally, so any of them can arrive from a DM, where there is no member to
 * read roles from. A gated command is refused there before any role is looked at.
 *
 * @param {Object} command - The command module.
 * @param {Object} interaction - The chat input interaction.
 * @returns {string|null} The refusal to show the member, or null.
 */
function refusal(command, interaction) {
  const tier = tierOf(command, interaction.options.getSubcommand(false));
  const gated = tier !== "public" || command.culvert;

  if (gated && !interaction.inGuild()) return "Error - Use this command in the server";
  if (command.culvert && interaction.member?.roles?.cache?.has(ROLES.FRIEND)) {
    return "Error - Friends do not have permission to use this command";
  }
  if (tier === "owner" && !isOwner(interaction.user.id)) return "Error - You do not have permission to use this command";
  if (tier === "bee" && !isBee(interaction.member, interaction.user.id)) {
    return "Error - Members do not have permission to use this command";
  }
  return null;
}

// Always answers the member: a command that throws after deferring used to leave "Saku is thinking..."
// on screen for good, because the catch only logged.
async function tellFailed(interaction) {
  const say = interaction.deferred || interaction.replied ? "editReply" : "reply";
  const payload = say === "reply" ? { content: FAILED, flags: MessageFlags.Ephemeral } : { content: FAILED };
  await interaction[say](payload).catch(() => {});
}

module.exports = {
  name: Events.InteractionCreate,
  refusal,
  tierOf,
  async execute(interaction) {
    // Handle Slash Commands
    if (interaction.isChatInputCommand()) {
      const command = interaction.client.commands.get(interaction.commandName);

      // Display an error if an invalid command was entered
      if (!command) {
        console.error(`Error - No command matching /${interaction.commandName} was found`);
        return;
      }

      // Only the DM refusal is private; the role refusals stay as they always were.
      const why = refusal(command, interaction);
      if (why) {
        const payload = interaction.inGuild() ? why : { content: why, flags: MessageFlags.Ephemeral };
        await interaction.reply(payload).catch(() => {});
        return;
      }

      try {
        await command.execute(interaction);
      } catch (error) {
        console.error(`Error - Could not execute the /${interaction.commandName} command`);
        console.error(error);
        await tellFailed(interaction);
      }
    }

    // Handle button interactions
    else if (interaction.isButton()) {
      if (interaction.customId.startsWith("checklist_")) {
        const displayName = interaction.member?.displayName || interaction.user.username;
        const completions = parseCompletionsFromMessage(interaction.message);
        const existing = completions.get(interaction.customId);

        if (existing !== undefined) {
          // Only the person who checked it can uncheck it
          if (existing === displayName) {
            completions.delete(interaction.customId);
          } else {
            await interaction.deferUpdate();
            return;
          }
        } else {
          completions.set(interaction.customId, displayName);
        }

        await interaction.update(buildChecklistMessage(completions));
      }
    }

    // Handle autocomplete functionality
    else if (interaction.isAutocomplete()) {
      const command = interaction.client.commands.get(interaction.commandName);

      if (!command?.autocomplete) return;

      try {
        await command.autocomplete(interaction);
      } catch (error) {
        console.error(error);
      }
    }
  },
};

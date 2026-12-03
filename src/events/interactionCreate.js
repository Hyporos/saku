const { Events } = require("discord.js");
const { buildChecklistMessage, parseCompletionsFromMessage } = require("../scheduling/checklist.js");
const { ROLES, isBee, isOwner } = require("../config/ids.js");
const { replyError } = require("../lib/replies.js");
const { log } = require("../lib/log.js");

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

// The usage line names the command and its options. Values are cut short, an attachment shows as its
// file name, and what someone typed to /chat or /say is never copied into the log, only that it ran.
const OPTION_CAP = 40;
const UNLOGGED_VALUES = new Set(["chat", "say"]);

function describeInvocation(interaction) {
  const subcommand = interaction.options.getSubcommand(false);
  const parts = [`/${interaction.commandName}${subcommand ? ` ${subcommand}` : ""}`];
  if (!UNLOGGED_VALUES.has(interaction.commandName)) {
    for (const opt of (interaction.options.data ?? []).flatMap((o) => o.options ?? [o])) {
      if (opt.value === undefined || opt.value === null) continue;
      const value = opt.attachment ? opt.attachment.name : String(opt.value);
      parts.push(`${opt.name}:${value.length > OPTION_CAP ? `${value.slice(0, OPTION_CAP)}…` : value}`);
    }
  }
  return parts.join(" ");
}

// Always answers the member: a command that throws after deferring used to leave "Saku is thinking..."
// on screen for good, because the catch only logged.
async function tellFailed(interaction) {
  await replyError(interaction, FAILED).catch(() => {});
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
        log.error("CMD", `No command matching /${interaction.commandName} was found`);
        return;
      }

      const who = interaction.member?.displayName ?? interaction.user.username;
      const invocation = describeInvocation(interaction);

      const why = refusal(command, interaction);
      if (why) {
        await replyError(interaction, why).catch(() => {});
        log.info("CMD", `${who} ${invocation} -> denied (${why.replace(/^Error - /, "")})`);
        return;
      }

      const startedAt = Date.now();
      try {
        await command.execute(interaction);
        log.info("CMD", `${who} ${invocation} -> ok (${Date.now() - startedAt}ms)`);
      } catch (error) {
        log.error("CMD", `${who} ${invocation} -> threw after ${Date.now() - startedAt}ms`, error);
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
        log.error("CMD", `/${interaction.commandName} autocomplete failed`, error);
      }
    }
  },
};

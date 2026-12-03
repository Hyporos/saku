const { Events, MessageFlags } = require("discord.js");
const { buildChecklistMessage, parseCompletionsFromMessage } = require("../lib/checklist.js");
const { ROLES, USERS } = require("../config/ids.js");
const { log } = require("../lib/log.js");

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

// What was actually typed, for the usage line. Values are truncated because a /chat or /say message
// is arbitrary prose and the point here is which command ran, not to mirror its whole payload into
// the log. Attachments become their filename: the url is a signed CDN link that would swamp the line.
const OPTION_CAP = 40;
function describeOptions(interaction) {
  const parts = [];
  for (const opt of interaction.options.data.flatMap((o) => o.options ?? [o])) {
    if (opt.value === undefined || opt.value === null) continue;
    const value = opt.attachment ? opt.attachment.name : String(opt.value);
    parts.push(`${opt.name}:${value.length > OPTION_CAP ? `${value.slice(0, OPTION_CAP)}…` : value}`);
  }
  return parts.length ? ` ${parts.join(" ")}` : "";
}

// A command that threw used to be logged and then dropped, leaving whoever ran it looking at
// Discord's "The application did not respond" with nothing to go on. Most commands catch internally
// and say something, but the ones that don't failed silently to the member. Now that every command
// is dispatched from one place, one reply covers all of them.
//
// Which call to use depends on what the command already did with the interaction: replying twice is
// an error, and so is editing a reply that was never made. Every branch is caught, because the most
// likely reason we are here at all is that the interaction token is already dead.
const FAILURE = "Error - something went wrong running that. It's been logged.";

async function replyWithFailure(interaction) {
  const payload = { content: FAILURE, flags: MessageFlags.Ephemeral };
  try {
    if (interaction.deferred) await interaction.editReply({ content: FAILURE });
    else if (interaction.replied) await interaction.followUp(payload);
    else await interaction.reply(payload);
  } catch {
    // The token expired or the command already consumed it; the log line above is the record.
  }
}

module.exports = {
  name: Events.InteractionCreate,
  async execute(interaction) {
    // Handle Slash Commands
    if (interaction.isChatInputCommand()) {
      const command = interaction.client.commands.get(interaction.commandName);

      // Display an error if an invalid command was entered
      if (!command) {
        log.error("CMD", `No command matching /${interaction.commandName} was found`);
        return;
      }

      // Access comes off the command module itself (`tier`, `tiers`, `culvert`), not from lists kept
      // here. Those lists had to be edited whenever a command was added, renamed or merged, and
      // forgetting meant a bee command silently became public with nothing to catch it. Two real
      // examples it was hiding: /weekly was described and documented as bee but never appeared in the
      // list, and "subtract" was listed but is a subcommand of /event, so commandName never matched
      // it and that check could not fire at all.
      const subcommand = interaction.options.getSubcommand(false);
      const tier = (subcommand && command.tiers?.[subcommand]) || command.tier || "public";

      // Every command passes through here, so usage is recorded once rather than in thirty command
      // files. Before this, a command only ever logged when it FAILED: there was no record of who ran
      // what, how often, or how slow anything was.
      const who = interaction.member?.displayName ?? interaction.user.username;
      const invocation = `/${interaction.commandName}${subcommand ? ` ${subcommand}` : ""}${describeOptions(interaction)}`;

      // Display an error message if Friends try to use culvert commands
      if (command.culvert && interaction.member.roles.cache.has(ROLES.FRIEND)) {
        interaction.reply(`Error - Friends do not have permission to use this command`);
        log.info("CMD", `${who} ${invocation} -> denied (friend)`);
        return;
      }

      // Display an error message if members try to use owner commands
      if (tier === "owner" && interaction.user.id !== USERS.OWNER) {
        interaction.reply(`Error - You do not have permission to use this command`);
        log.warn("CMD", `${who} ${invocation} -> denied (owner only)`);
        return;
      }

      // Display an error message if members try to use bee commands. The owner is an exception.
      if (tier === "bee" && !interaction.member.roles.cache.has(ROLES.BEE) && interaction.user.id !== USERS.OWNER) {
        interaction.reply(`Error - Members do not have permission to use this command`);
        log.warn("CMD", `${who} ${invocation} -> denied (bee only)`);
        return;
      }

      // Display an error message if the command fails
      const startedAt = Date.now();
      try {
        await command.execute(interaction);
        log.info("CMD", `${who} ${invocation} -> ok (${Date.now() - startedAt}ms)`);
      } catch (error) {
        log.error("CMD", `${who} ${invocation} -> threw after ${Date.now() - startedAt}ms`, error);
        await replyWithFailure(interaction);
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

      if (!command) return;

      try {
        await command.autocomplete(interaction);
      } catch (error) {
        log.error("CMD", `/${interaction.commandName} autocomplete failed`, error);
      }
    }
  },
};

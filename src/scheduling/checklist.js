const {
  ContainerBuilder,
  TextDisplayBuilder,
  SeparatorBuilder,
  SectionBuilder,
  ButtonBuilder,
  ButtonStyle,
  MessageFlags,
} = require("discord.js");
const { CHANNELS, ROLES } = require("../config/ids.js");
const { ACCENT } = require("../config/brand.js");
const { log } = require("../lib/log.js");

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

const CHECKLIST_CHANNEL_ID = CHANNELS.REMINDERS_SCAN;

// One entry per weekly task. The id is used as the button's customId.
const CHECKLIST_ITEMS = [
  { id: "checklist_3", title: "Saku Guild Skills" },
  { id: "checklist_2", title: "Sakuwu Guild Skills" },
  { id: "checklist_1", title: "Hana Guild Skills" },
  { id: "checklist_5", title: "Scan Saku Culvert Scores" },
  { id: "checklist_4", title: "Saku In-Game Rank Movement" },
];

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

const buildChecklistMessage = (completions = new Map()) => {
  const container = new ContainerBuilder()
    .setAccentColor(ACCENT)
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent("## Weekly Checklist\nHere are this week's tasks. Mark each one as done when complete.")
    )
    .addSeparatorComponents(new SeparatorBuilder());

  CHECKLIST_ITEMS.forEach((item, i) => {
    const completedBy = completions.get(item.id) ?? null;
    const button = completedBy
      ? new ButtonBuilder().setCustomId(item.id).setLabel(completedBy).setStyle(ButtonStyle.Success)
      : new ButtonBuilder().setCustomId(item.id).setLabel("Mark Done").setStyle(ButtonStyle.Secondary);

    if (i > 0) container.addSeparatorComponents(new SeparatorBuilder());
    container.addSectionComponents(
      new SectionBuilder()
        .addTextDisplayComponents(new TextDisplayBuilder().setContent(`**${item.title}**`))
        .setButtonAccessory(button)
    );
  });

  return { flags: MessageFlags.IsComponentsV2, components: [container] };
};

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

// Reads completed items from the existing message so state is preserved on each button click.
const parseCompletionsFromMessage = (message) => {
  const completions = new Map();

  const container = message.toJSON().components?.[0];
  if (!container?.components) return completions;

  for (const child of container.components) {
    if (child.type === 9 && child.accessory?.style === 3) {
      completions.set(child.accessory.custom_id, child.accessory.label);
    }
  }

  return completions;
};

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

const sendWeeklyChecklist = async (client) => {
  const channel = client.channels.cache.get(CHECKLIST_CHANNEL_ID);

  if (!channel) {
    log.error("CRON", "Weekly checklist channel not found");
    return;
  }

  await channel.send(`<@&${ROLES.BEE}>`);
  await channel.send(buildChecklistMessage());
};

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

module.exports = {
  sendWeeklyChecklist,
  buildChecklistMessage,
  parseCompletionsFromMessage,
};

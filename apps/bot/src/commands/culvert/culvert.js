const {
  SlashCommandBuilder,
  EmbedBuilder,
  ContainerBuilder,
  TextDisplayBuilder,
  MediaGalleryBuilder,
  MediaGalleryItemBuilder,
  SeparatorBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  StringSelectMenuBuilder,
  MessageFlags,
} = require("discord.js");
const culvertSchema = require("../../schemas/culvertSchema.js");
const characterMetaSchema = require("../../schemas/characterMetaSchema.js");
const { EMOJIS, EMOJI_IDS } = require("../../config/ids.js");
const { ACCENT, SAKU_ICON } = require("../../config/brand.js");
const {
  getAllCharacters,
  getResetDates,
  formatWeek,
  nameMatch,
  normalizeName,
  MAX_SCORE,
  RANKINGS_PAGE,
} = require("../../domain/culvert/utils.js");
const { setWeekScore, snapshotNote } = require("../../domain/culvert/scores.js");
const { fetchRanking } = require("../../domain/culvert/characterMeta.js");
const {
  GRAPH_COLOR,
  GRAPH_FAILED,
  computeStats,
  loadScoreIndex,
  loadFinalizedWeeks,
  buildLineChart,
  textPanel,
  rgbToInt,
  promptWeekCount,
} = require("../../domain/culvert/chart.js");
const { logAction } = require("../../lib/actionLog.js");
const { clearScanCache } = require("../../api/scanCache.js");
const { replyError } = require("../../lib/replies.js");
const dayjs = require("dayjs");
const utc = require("dayjs/plugin/utc");
dayjs.extend(utc);
const { log } = require("../../lib/log.js");

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
// Everything a member does with culvert, under one command: /culvert gpq, graph, graphcolor, profile
// and rankings (decision 58). One file, because the command loaders read one level deep and every file
// under commands/ must be a whole command.

// Every linked character, not just your own: graph and profile show anyone's, so offering only your own
// left no way to find the name you were actually after.
async function everyCharacterAutocomplete(interaction) {
  const value = interaction.options.getFocused().toLowerCase();
  const docs = await culvertSchema.find({}, { "characters.name": 1 }).lean();

  const filtered = docs
    .flatMap((doc) => (doc.characters ?? []).map((character) => character.name))
    .filter((name) => name?.toLowerCase().includes(value))
    .sort((a, b) => a.localeCompare(b))
    .slice(0, 25);

  await interaction.respond(filtered.map((name) => ({ name, value: name }))).catch(() => {});
}

// ⎯⎯ /culvert gpq ⎯⎯ //

// Only your own characters: you can only log a score to one of them.
async function gpqAutocomplete(interaction) {
  // A member with nothing linked has no document at all, and reading `.characters` off null threw
  // every time one of them started typing this command.
  const user = await culvertSchema.findById(interaction.user.id, "characters").lean();
  const value = interaction.options.getFocused().toLowerCase();

  const filtered = (user?.characters ?? [])
    .map((character) => character.name)
    .filter((name) => name?.toLowerCase().includes(value))
    .sort((a, b) => a.localeCompare(b))
    .slice(0, 25);

  await interaction.respond(filtered.map((name) => ({ name, value: name }))).catch(() => {});
}

async function gpqExecute(interaction) {
  // Parse the command arguments
  const characterOption = interaction.options.getString("character");
  const scoreOption = interaction.options.getInteger("score");

  // Get the current reset date (Thursday 12:00 AM UTC)
  const { reset } = getResetDates();

  // One lookup covers all of it. This used to be four separate queries against the same document:
  // is the character linked, does it belong to you, fetch it, and does it already have a score.
  const user = await culvertSchema.findById(interaction.user.id, "characters").lean();
  if (!user?.characters?.length) {
    return replyError(interaction, "Error - You have no characters linked yet");
  }

  let character;
  if (characterOption) {
    character = user.characters.find((entry) => entry.name.toLowerCase() === characterOption.toLowerCase());
    if (!character) {
      return replyError(interaction, `Error - The character **${characterOption}** is not linked to you`);
    }
  } else {
    // If no character was specified, auto-select if the user only has one linked
    if (user.characters.length > 1) {
      return replyError(interaction,
        "Error - You have multiple characters linked. Please specify which character to log the score for"
      );
    }
    character = user.characters[0];
  }

  const scores = character.scores ?? [];

  // Find the character's best (highest) score, ignoring the week being written so that correcting
  // this week's own entry upward still reads as a personal best.
  const bestScore = scores
    .filter((score) => score.date !== reset)
    .reduce((best, score) => Math.max(best, score.score), 0);

  const { created, snapshot } = await setWeekScore(character.name, reset, scoreOption, interaction.user.id);
  clearScanCache(); // the webapp scanner holds its own copy of the scores

  // /culvert gpq writes no log line of its own; a change that reaches a finalized week (finalized early,
  // mid-week) is worth one, since /weekly and the rankings move with it.
  const note = snapshotNote(snapshot);
  if (note) {
    await logAction({
      action: "Edit Finalized Week",
      target: String(character.name),
      details: `/culvert gpq score ${scoreOption} for ${reset}${note}`,
      category: "edit",
      actorId: String(interaction.user.id),
    });
  }

  // Handle Responses
  const isNewPB = scoreOption > bestScore;
  log.info(
    "CULVERT",
    `${character.name} ${created ? "scored" : "updated to"} ${scoreOption.toLocaleString()} for ${reset}${isNewPB ? " (personal best)" : ""}`
  );

  await interaction.reply(
    created
      ? `**${character.name}** has scored **${scoreOption}**${isNewPB ? " :trophy:" : ""} for this week (${formatWeek(reset)})`
      : `**${character.name}**'s score has been updated to **${scoreOption}**${isNewPB ? " :trophy:" : ""} for this week (${formatWeek(reset)})`
  );

  // React to the message. A missing or renamed emote must not fail the command after the score has
  // already been saved and reported.
  const reply = await interaction.fetchReply().catch(() => null);
  if (!reply) return;

  await reply.react(EMOJI_IDS.THUMB_SHADOW).catch(() => {}); // sakuThumbShadow for all scores
  if (isNewPB) await reply.react(EMOJI_IDS.STONKS).catch(() => {}); // sakuStonks for PBs
}

// ⎯⎯ /culvert graph ⎯⎯ //
// Interactive per-character culvert progression graph (Components V2).

const GUILD_LINE = "255,255,255"; // neutral white for the guild-median line
const FOOTER = "-# Change your graph color with `/culvert graphcolor`";
const RANK_LABEL_MAX = 16; // beyond this many weeks the per-point rank labels overlap, so hide them

// datalabels formatter (spliced into the chart as a real function by QuickChart): shows
// "N/A" for weeks the character didn't submit, otherwise the rank number.
const RANK_NA_FORMATTER =
  "function(value, context){return (context.dataset.naFlags && context.dataset.naFlags[context.dataIndex]) ? 'N/A' : value;}";

const VIEWS = { score: "Score", scoremedian: "Score + Median", rank: "Rank" };

// What the "only dates back N weeks" note calls the limited thing, per view. Score isn't here: it is
// the character's own history and has no guild-data limit to report.
const REACH_LABEL = { scoremedian: "Guild median", rank: "Guild rank" };

// The character's most recent `weeks` score entries (oldest→newest), optionally dropping
// missed (0) weeks.
// `usable` narrows the pool BEFORE the slice, so a view that can't draw certain weeks still gets the
// full count asked for. Filtering after the slice would silently shorten the chart: the last 8 weeks
// minus the two most recent unfinalized ones is 6 points, where stepping two further back gives 8.
function selectCharWeeks(char, weeks, omit, usable = null) {
  const sorted = [...(char.scores ?? [])].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  let filtered = omit ? sorted.filter((s) => s.score > 0) : sorted;
  if (usable) filtered = filtered.filter(usable);
  return filtered.slice(-weeks);
}

// How far back a view can actually reach for this character. Rank needs a finalized snapshot to place
// someone against the guild, and the median needs one to have a guild to take a median of, so both
// stop at the oldest week that has guild data behind it. The plain score view is the character's own
// history and has no such limit, so it returns null.
async function viewCap(state, char, getScoreIndex) {
  if (state.view === "score") return null;
  const { finalized } = await getScoreIndex();
  const sorted = [...(char.scores ?? [])].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  const filtered = state.omit ? sorted.filter((s) => s.score > 0) : sorted;
  return filtered.filter((s) => finalized.has(s.date)).length;
}

// Rank and Median can't reach further back than the guild has data, so the week count follows the
// view instead of silently claiming a range it isn't drawing: switching into a limited view drops the
// number to that view's reach, and switching back to Score restores the larger number the person
// picked. `uncapped` holds that original choice, so bouncing between the two limited views never
// loses it, and a view whose cap is looser than the last one gets as much of it back as it can take.
// Pure so the state machine can be tested without driving Discord components.
function applyCap(state, cap) {
  const wanted = state.uncapped ?? { weeks: state.weeks, weeksSet: state.weeksSet };

  if (cap != null && cap >= 2 && wanted.weeks > cap) {
    state.uncapped ??= wanted;
    state.weeks = cap;
    state.weeksSet = true; // show the clamped number, otherwise the change is invisible
    return state;
  }
  if (state.uncapped) {
    state.weeks = state.uncapped.weeks;
    state.weeksSet = state.uncapped.weeksSet;
    state.uncapped = null;
  }
  return state;
}

// getScoreIndex lazily loads the guild score index (only the Median/Rank views need it).
async function renderCharGraph(state, char, getScoreIndex) {
  const selected = selectCharWeeks(char, state.weeks, state.omit);
  if (selected.length < 2) {
    return { error: `**${char.name}** needs at least 2 scores${state.omit ? " (with missed weeks hidden)" : ""} to graph.` };
  }

  const labels = selected.map((s) => formatWeek(s.date));
  const color = char.graphColor || GRAPH_COLOR;

  // Placement among all non-zero submitted scores that week (1 = top). Axis reversed so the
  // best rank sits at the top; unsubmitted weeks drop to the bottom labelled "N/A".
  if (state.view === "rank") {
    const { index: scoreIndex, finalized } = await getScoreIndex();
    // A rank is a placement against the whole guild, so it only means anything for a week that has
    // a finalized snapshot. Weeks without one are dropped from this view rather than padded with
    // N/A: a partial week would rank someone against the handful who have logged so far, and a week
    // from before finalization existed would rank them against whoever is still linked today.
    const ranked = selectCharWeeks(char, state.weeks, state.omit, (s) => finalized.has(s.date));
    if (ranked.length < 2) {
      return { error: `**${char.name}** needs at least 2 scores in finalized weeks to show rank.` };
    }

    const rankLabels = ranked.map((s) => formatWeek(s.date));
    const perWeek = ranked.map((s) => {
      if (s.score <= 0) return null;
      const guild = (scoreIndex.get(s.date) ?? []).filter((x) => x > 0).sort((a, b) => b - a);
      return guild.indexOf(s.score) + 1 || null;
    });
    const ranks = perWeek.filter((r) => r != null);
    const bottom = ranks.length ? Math.max(...ranks) : 1;
    const data = perWeek.map((r) => (r == null ? bottom : r));
    const naFlags = perWeek.map((r) => r == null);
    return {
      url: await buildLineChart(rankLabels, [{ label: "Rank", data, color, fill: "start", naFlags }], {
        yTicks: { reverse: true, precision: 0 },
        datalabels:
          ranked.length <= RANK_LABEL_MAX
            ? { display: true, align: "top", anchor: "end", color: "rgba(255,255,255,0.9)", font: { size: 12, weight: "bold" }, formatter: RANK_NA_FORMATTER }
            : null,
      }),
    };
  }

  const series = [{ label: char.name, data: selected.map((s) => s.score), color, fill: true }];

  // Score + the guild median overlaid as a faint dashed line
  if (state.view === "scoremedian") {
    const { index: scoreIndex, finalized } = await getScoreIndex();
    // Only finalized weeks, exactly like rank. A median is a statement about the whole guild, so a
    // week that hasn't finalized would take it from the handful who happen to have logged so far,
    // and a week from before finalization existed would take it from whoever is still linked today.
    // Both are misleading, so those weeks are dropped rather than drawn, and the view simply starts
    // where the guild data starts.
    const usable = selectCharWeeks(char, state.weeks, state.omit, (s) => finalized.has(s.date));
    if (usable.length < 2) {
      return { error: `**${char.name}** needs at least 2 scores in weeks with guild data to show the median.` };
    }
    const medianLabels = usable.map((s) => formatWeek(s.date));
    const medianSeries = [
      { label: char.name, data: usable.map((s) => s.score), color, fill: true },
      {
        label: "Guild median",
        data: usable.map((s) => {
          const g = computeStats(scoreIndex.get(s.date) ?? []);
          return g ? g.p50 : null;
        }),
        color: GUILD_LINE,
        dashed: true,
        dim: true,
        points: false,
      },
    ];
    return { url: await buildLineChart(medianLabels, medianSeries, { legend: true }) };
  }

  // Raw score
  return { url: await buildLineChart(labels, series) };
}

// ⎯⎯ Panel ⎯⎯ //

function buildCharPanel(state, characters, { imageUrl, note, disabled = false }) {
  const char = characters[state.charIndex];

  const container = new ContainerBuilder()
    .setAccentColor(rgbToInt(char.graphColor) ?? ACCENT)
    .addTextDisplayComponents(new TextDisplayBuilder().setContent(`## ${char.name}'s Culvert Graph`));

  // Both of these views are bounded by how far back the guild has finalized data, not by how much
  // history the character has, so the range quietly stops short of what was asked for. Saying so
  // beats leaving someone to wonder why their 30 weeks came back as 17. Named for the view actually
  // on screen rather than listing both, since only one of them is drawn at a time.
  if (state.cap != null && REACH_LABEL[state.view]) {
    container.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `-# ${REACH_LABEL[state.view]} only dates back ${state.cap} ${state.cap === 1 ? "week" : "weeks"}`
      )
    );
  }

  if (imageUrl) {
    container.addMediaGalleryComponents(new MediaGalleryBuilder().addItems(new MediaGalleryItemBuilder().setURL(imageUrl)));
  } else {
    container.addTextDisplayComponents(new TextDisplayBuilder().setContent(note ?? "No data."));
  }

  container.addSeparatorComponents(new SeparatorBuilder());

  // Character switcher (only when the roster has more than one)
  if (characters.length > 1) {
    container.addActionRowComponents(
      new ActionRowBuilder().addComponents(
        new StringSelectMenuBuilder()
          .setCustomId("graph_char")
          .setDisabled(disabled)
          .addOptions(characters.map((c, idx) => ({ label: c.name, value: String(idx), default: idx === state.charIndex })))
      )
    );
  }

  // View toggle
  container.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      ...Object.entries(VIEWS).map(([value, label]) =>
        new ButtonBuilder()
          .setCustomId(`graph_view_${value}`)
          .setLabel(label)
          .setStyle(value === state.view ? ButtonStyle.Primary : ButtonStyle.Secondary)
          .setDisabled(disabled)
      )
    )
  );

  // Context controls
  container.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId("graph_weeks")
        .setLabel(state.weeksSet ? `${state.weeks} weeks` : "# of Weeks")
        .setStyle(state.weeksSet ? ButtonStyle.Success : ButtonStyle.Secondary)
        .setDisabled(disabled),
      new ButtonBuilder()
        .setCustomId("graph_omit")
        .setLabel("Hide Missed Weeks")
        .setStyle(state.omit ? ButtonStyle.Success : ButtonStyle.Secondary)
        .setDisabled(disabled)
    )
  );

  container.addTextDisplayComponents(new TextDisplayBuilder().setContent(FOOTER));

  return { components: [container], flags: MessageFlags.IsComponentsV2 };
}

async function graphExecute(interaction) {
  const charOption = interaction.options.getString("character");

  // With a character given, graph that character (anyone's) and its owner's roster in the
  // switcher; otherwise default to the invoker's own characters.
  let characters;
  let startIndex = 0;
  if (charOption) {
    const doc = await culvertSchema
      .findOne({ "characters.name": nameMatch(charOption) }, { characters: 1 })
      .lean();
    if (!doc) {
      return replyError(interaction, `Error - No character named **${charOption}** was found`);
    }
    characters = doc.characters;
    startIndex = Math.max(0, characters.findIndex((c) => c.name.toLowerCase() === charOption.toLowerCase()));
  } else {
    const doc = await culvertSchema.findById(interaction.user.id, "characters").lean();
    if (!doc || !doc.characters || doc.characters.length === 0) {
      return replyError(interaction, "Error - You have no characters linked yet");
    }
    characters = doc.characters;
  }

  const startChar = characters[startIndex];
  if ((startChar.scores?.length ?? 0) < 2) {
    return replyError(interaction, `Error - **${startChar.name}** needs at least 2 scores to graph`);
  }

  await interaction.reply(textPanel("Rendering graph…"));

  // Guild scores are only needed by the Median/Rank views — load once, on first use.
  let scoreCache = null;
  const getScoreIndex = async () => {
    if (!scoreCache) {
      const [index, finalized] = await Promise.all([loadScoreIndex(), loadFinalizedWeeks()]);
      scoreCache = { index, finalized };
    }
    return scoreCache;
  };

  // `cap` is how far back the current view can actually reach — null in Score, which has no limit.
  // Kept on state so the panel can say so without recomputing it.
  const state = { charIndex: startIndex, weeks: 8, weeksSet: false, omit: false, view: "score", uncapped: null, cap: null };
  const render = async () => {
    const r = await renderCharGraph(state, characters[state.charIndex], getScoreIndex);
    return r.error || r.url ? r : { error: GRAPH_FAILED };
  };

  // Rank and Median can't reach further back than the guild has data, so the week count follows the
  // view instead of silently lying: switching into one of them drops the number to that view's
  // limit, and switching back to Score puts the larger number the person picked back. `uncapped`
  // holds that original choice, so bouncing between the two limited views never loses it.
  const reconcileWeeks = async () => {
    state.cap = await viewCap(state, characters[state.charIndex], getScoreIndex);
    return applyCap(state, state.cap);
  };

  let lastUrl = null;
  let lastNote = null;
  const first = await render();
  lastUrl = first.url ?? null;
  lastNote = first.error ?? null;
  const message = await interaction.editReply(buildCharPanel(state, characters, { imageUrl: lastUrl, note: first.error }));

  const collector = message.createMessageComponentCollector({ idle: 300_000, time: 14 * 60 * 1000 }); // the token, and with it the end handler, dies at 15 minutes

  collector.on("collect", async (i) => {
    try {
      if (i.user.id !== interaction.user.id) {
        return i.reply({ content: "This isn't your graph panel. Run `/culvert graph` for your own.", flags: MessageFlags.Ephemeral }).catch(() => {});
      }

      // # of Weeks modal — showModal must be the first response, so no deferUpdate here
      if (i.customId === "graph_weeks") {
        const cap = await viewCap(state, characters[state.charIndex], getScoreIndex);
        state.cap = cap;
        const res = await promptWeekCount(i, {
          customId: "graph_weeks_modal",
          // Asking for 52 weeks of rank when only 17 are finalized is a request that can't be met,
          // so the ceiling offered here is the current view's reach, not the raw score count.
          max: Math.max(2, Math.min(characters[state.charIndex].scores.length, cap ?? Infinity)),
          current: state.weeks,
        });
        if (!res) return;
        if (res.error) return replyError(res.submit, res.error).catch(() => {});

        state.weeks = res.value;
        state.weeksSet = true;
        state.uncapped = null; // typing a number is a fresh choice, so there's nothing left to restore

        const r = await render();
        lastUrl = r.url ?? null;
        lastNote = r.error ?? null;
        return res.submit.editReply(buildCharPanel(state, characters, { imageUrl: r.url, note: r.error }));
      }

      await i.deferUpdate();
      if (i.customId === "graph_char") state.charIndex = Number(i.values[0]);
      else if (i.customId.startsWith("graph_view_")) state.view = i.customId.slice("graph_view_".length);
      else if (i.customId === "graph_omit") state.omit = !state.omit;

      // All three of those move the limit: a different character has a different history, and
      // hiding missed weeks changes how many usable weeks are left.
      await reconcileWeeks();

      const r = await render();
      lastUrl = r.url ?? null;
      lastNote = r.error ?? null;
      await i.editReply(buildCharPanel(state, characters, { imageUrl: r.url, note: r.error }));
    } catch (err) {
      log.error("CULVERT", "/culvert graph interaction failed", err);
    }
  });

  collector.on("end", async () => {
    try {
      await interaction.editReply(
        buildCharPanel(state, characters, { imageUrl: lastUrl, note: lastNote, disabled: true })
      );
    } catch {
      // message may have been deleted
    }
  });
}

// ⎯⎯ /culvert graphcolor ⎯⎯ //

const EPHEMERAL_V2 = MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral;

// Selectable graph colors (line + fill on the dark chart card). Order runs warm → cool.
// Keep in sync with GRAPH_COLORS in apps/webapp/src/features/admin/constants.ts
const COLORS = [
  { key: "pink", label: "Saku Pink", rgb: "255,189,213", emoji: { id: "1530345810787569877", name: "sakupink" } },
  { key: "rose", label: "Hot Pink", rgb: "232,60,150", emoji: { id: "1530345717728546906", name: "hotpink" } },
  { key: "red", label: "Red", rgb: "189,36,36", emoji: { id: "1530345800528298096", name: "red" } },
  { key: "coral", label: "Coral", rgb: "251,113,90", emoji: { id: "1530345667661398117", name: "coral" } },
  { key: "orange", label: "Orange", rgb: "214,110,45", emoji: { id: "1530345778885955816", name: "orange" } },
  { key: "gold", label: "Gold", rgb: "234,179,8", emoji: { id: "1530345691849818152", name: "gold" } },
  { key: "yellow", label: "Yellow", rgb: "235,215,45", emoji: { id: "1530345845273264148", name: "yellow" } },
  { key: "lime", label: "Lime", rgb: "132,204,22", emoji: { id: "1530345756832174111", name: "lime" } },
  { key: "green", label: "Green", rgb: "58,180,31", emoji: { id: "1530345703317049496", name: "green" } },
  { key: "mint", label: "Mint Green", rgb: "173,235,179", emoji: { id: "1530345767577981078", name: "mintgreen" } },
  { key: "cyan", label: "Cyan", rgb: "34,211,238", emoji: { id: "1530345679678083236", name: "cyan" } },
  { key: "blue", label: "Blue", rgb: "45,140,214", emoji: { id: "1530345650452037693", name: "blue" } },
  { key: "indigo", label: "Indigo", rgb: "99,102,241", emoji: { id: "1530345728675676380", name: "indigo" } },
  { key: "purple", label: "Purple", rgb: "145,68,207", emoji: { id: "1530345789459795968", name: "purple" } },
  { key: "lavender", label: "Lavender", rgb: "200,160,240", emoji: { id: "1530345746463719649", name: "lavender" } },
  { key: "slate", label: "Slate", rgb: "148,163,184", emoji: { id: "1530345822196203550", name: "slate" } },
  { key: "white", label: "White", rgb: "240,240,240", emoji: { id: "1530345832258469978", name: "white" } },
];

// key → color (with precomputed accent int), so lookups are O(1) and parsing happens once.
const COLOR_BY_KEY = new Map(COLORS.map((c) => [c.key, { ...c, int: rgbToInt(c.rgb) }]));

// Builds the preview dataset: the invoker's first graphable character (basic score view,
// last 8 weeks) or a synthetic sample line when they have nothing to graph.
function buildPreviewData(characters) {
  const graphable = characters.find((c) => (c.scores?.length ?? 0) >= 2);
  if (graphable) {
    const selected = [...graphable.scores].sort((a, b) => a.date.localeCompare(b.date)).slice(-8);
    return {
      name: graphable.name,
      labels: selected.map((s) => formatWeek(s.date)),
      data: selected.map((s) => s.score),
    };
  }
  const sample = [41250, 47800, 45300, 52100, 58600, 56200, 64900, 71500];
  return {
    name: "Sample",
    labels: sample.map((_, i) => formatWeek(dayjs(getResetDates().reset).subtract(7 - i, "week").format("YYYY-MM-DD"))),
    data: sample,
  };
}

function renderPreview(key, preview) {
  return buildLineChart(preview.labels, [
    { label: preview.name, data: preview.data, color: COLOR_BY_KEY.get(key).rgb, fill: true },
  ]);
}

// ⎯⎯ Panel ⎯⎯ //

function buildColorPanel(state, { imageUrl, disabled = false }) {
  const selected = COLOR_BY_KEY.get(state.key);
  const applied = state.savedKey ? COLOR_BY_KEY.get(state.savedKey) : null;
  const isSaved = state.key === state.savedKey;

  const container = new ContainerBuilder()
    .setAccentColor(selected.int)
    .addTextDisplayComponents(new TextDisplayBuilder().setContent("## Graph Color Picker"))
    .addMediaGalleryComponents(new MediaGalleryBuilder().addItems(new MediaGalleryItemBuilder().setURL(imageUrl)))
    .addSeparatorComponents(new SeparatorBuilder())
    .addActionRowComponents(
      new ActionRowBuilder().addComponents(
        new StringSelectMenuBuilder()
          .setCustomId("gc_select")
          .setPlaceholder("Choose a color")
          .setDisabled(disabled)
          .addOptions(COLORS.map((c) => ({ label: c.label, value: c.key, emoji: c.emoji, default: c.key === state.key })))
      )
    )
    .addActionRowComponents(
      new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId("gc_save")
          .setLabel(isSaved ? "Applied" : "Apply Color")
          .setStyle(ButtonStyle.Success)
          .setDisabled(disabled || !state.hasChars || isSaved)
      )
    )
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(`-# Applied color: **${applied ? applied.label : "None"}**`)
    );

  return { components: [container], flags: EPHEMERAL_V2 };
}

async function graphColorExecute(interaction) {
  const doc = await culvertSchema.findById(interaction.user.id, "characters").lean();
  const characters = doc?.characters ?? [];
  const currentRgb = characters[0]?.graphColor || GRAPH_COLOR;

  const preview = buildPreviewData(characters);
  const currentKey = COLORS.find((c) => c.rgb === currentRgb)?.key ?? null;
  const state = {
    key: currentKey ?? "pink",
    savedKey: currentKey,
    hasChars: characters.length > 0,
  };

  await interaction.reply({ ...textPanel("Rendering preview…"), flags: EPHEMERAL_V2 });

  let lastUrl = await renderPreview(state.key, preview);
  const message = await interaction.editReply(buildColorPanel(state, { imageUrl: lastUrl }));

  const collector = message.createMessageComponentCollector({ idle: 300_000, time: 14 * 60 * 1000 }); // the token, and with it the end handler, dies at 15 minutes

  collector.on("collect", async (i) => {
    try {
      if (i.user.id !== interaction.user.id) {
        return i.reply({ content: "This isn't your color panel. Run `/culvert graphcolor` for your own.", flags: MessageFlags.Ephemeral }).catch(() => {});
      }

      await i.deferUpdate();

      if (i.customId === "gc_select") {
        if (i.values[0] === state.key) return; // no change — skip the re-render
        state.key = i.values[0];
        lastUrl = await renderPreview(state.key, preview);
        return i.editReply(buildColorPanel(state, { imageUrl: lastUrl }));
      }

      if (i.customId === "gc_save") {
        await culvertSchema.findByIdAndUpdate(interaction.user.id, {
          $set: { "characters.$[].graphColor": COLOR_BY_KEY.get(state.key).rgb },
        });
        state.savedKey = state.key;
        return i.editReply(buildColorPanel(state, { imageUrl: lastUrl }));
      }
    } catch (err) {
      log.error("CULVERT", "/culvert graphcolor interaction failed", err);
    }
  });

  collector.on("end", async () => {
    try {
      await interaction.editReply(buildColorPanel(state, { imageUrl: lastUrl, disabled: true }));
    } catch {
      // message may have been deleted
    }
  });
}

// ⎯⎯ /culvert profile ⎯⎯ //

const PREVIOUS_SCORES = 4;
const YEAR_WEEKS = 52;

// Ranks are deliberately built from the live roster rather than from the finalized week snapshots.
// The snapshots include everyone who has since left, and placing a current member behind a string of
// people who are no longer in the guild is not a rank anyone wants to read.
async function rankOf(name, lastReset) {
  const docs = await culvertSchema.find({}, { "characters.name": 1, "characters.scores": 1 }).lean();
  const characters = docs.flatMap((doc) => doc.characters ?? []).filter((character) => character.name);

  const target = name.toLowerCase();
  const weekly = [];
  const yearly = [];

  for (const character of characters) {
    const scores = character.scores ?? [];
    weekly.push({
      name: character.name,
      score: scores.find((score) => score.date === lastReset)?.score ?? 0,
    });
    yearly.push({
      name: character.name,
      score: scores.slice(-YEAR_WEEKS).reduce((sum, score) => sum + score.score, 0),
    });
  }

  const place = (list) => {
    list.sort((a, b) => b.score - a.score);
    const index = list.findIndex((entry) => entry.name.toLowerCase() === target);
    return index === -1 ? null : index + 1;
  };

  return { weeklyRank: place(weekly), yearlyRank: place(yearly), rosterSize: characters.length };
}

// The last few weeks, newest first. A week with no entry at all is shown as a miss rather than left
// out, since a gap in the list reads as though it never happened.
function previousScores(scores, reset) {
  if (!scores.length) return "```No scores yet```";

  const recent = [...scores]
    .sort((a, b) => b.date.localeCompare(a.date))
    .filter((score) => score.date !== reset)
    .slice(0, PREVIOUS_SCORES);

  if (!recent.length) return "```No previous weeks yet```";

  return `\`\`\`${recent.map((score) => `${formatWeek(score.date)}: ${score.score.toLocaleString()}`).join("\n")}\`\`\``;
}

async function profileExecute(interaction) {
  const characterOption = interaction.options.getString("character");

  await interaction.deferReply();

  // Get the last reset and current reset dates (Thursday 12:00 AM UTC)
  const { lastReset, reset } = getResetDates();

  // With a character given, show that one (anyone's); otherwise default to the invoker's own, the
  // same way /culvert graph does.
  let character;
  if (characterOption) {
    const doc = await culvertSchema
      .findOne({ "characters.name": nameMatch(characterOption) }, { "characters.$": 1 })
      .lean();
    if (!doc) {
      return replyError(interaction, `Error - The character **${characterOption}** is not linked to any user`);
    }
    character = doc.characters[0];
  } else {
    const doc = await culvertSchema.findById(interaction.user.id, "characters").lean();
    if (!doc?.characters?.length) {
      return replyError(interaction, "Error - You have no characters linked yet");
    }
    if (doc.characters.length > 1) {
      return replyError(interaction,
        "Error - You have multiple characters linked. Please specify which one to view"
      );
    }
    character = doc.characters[0];
  }

  // Get and sort all scores by date, from oldest to newest
  const scores = [...(character.scores ?? [])].sort((a, b) => a.date.localeCompare(b.date));

  const totalScore = scores.slice(-YEAR_WEEKS).reduce((sum, score) => sum + score.score, 0);
  const bestScore = scores.reduce((best, score) => Math.max(best, score.score), 0);
  const submittedWeeks = scores.filter((score) => score.score > 0);

  // A character with no scores at all divided by zero and printed NaN%.
  const participation = scores.length ? Math.round((submittedWeeks.length / scores.length) * 100) : 0;

  const currentScore = scores.find((score) => score.date === reset)?.score ?? 0;
  const { weeklyRank, yearlyRank } = await rankOf(character.name, lastReset);

  // The rankings lookup is best effort: a profile is mostly guild data, and Nexon being slow or
  // down should cost the class and level line, not the whole reply. The old version put the request
  // in a `.then()` inside a `try`, so a rejection escaped the catch entirely and the interaction was
  // never answered at all.
  let ranked = null;
  try {
    ranked = await fetchRanking(character.name);
  } catch (error) {
    log.error("CULVERT", "/culvert profile could not reach the rankings", error?.message ?? error);
  }

  // `"prefix" + value || fallback` reads as `("prefix" + value) || fallback`, and a prefixed string
  // is always truthy, so the fallback could never be reached and a missing character produced a
  // thumbnail URL ending in "undefined".
  const portrait = ranked?.characterImgURL ? `https://i.mapleranks.com/u/${ranked.characterImgURL.slice(38)}` : null;

  const profile = new EmbedBuilder()
    .setColor(ACCENT)
    .setTitle(character.name)
    .setAuthor({ name: "Culvert Profile" })
    .setURL(RANKINGS_PAGE(character.name))
    .addFields(
      { name: "Class", value: ranked?.jobName || "Unknown", inline: true },
      { name: "Level", value: `${ranked?.level ?? "?"}`, inline: true },
      { name: "Member Since", value: dayjs(character.memberSince).format("MMM DD, YYYY"), inline: true }
    )
    .addFields(
      { name: "Current Score", value: currentScore.toLocaleString(), inline: true },
      { name: "Weekly Rank", value: weeklyRank ? `${weeklyRank}` : "Unranked", inline: true },
      { name: "Personal Best", value: bestScore.toLocaleString(), inline: true }
    )
    .addFields({ name: "Previous Scores", value: previousScores(scores, reset), inline: false })
    .addFields(
      { name: "Yearly Score", value: totalScore.toLocaleString(), inline: true },
      { name: "Yearly Rank", value: yearlyRank ? `${yearlyRank}` : "Unranked", inline: true },
      {
        name: "Participation",
        value: `${submittedWeeks.length}/${scores.length} (${participation}%)`,
        inline: true,
      }
    )
    .setFooter({
      text: "Submit scores with /culvert gpq • Visualize progress with /culvert graph",
      iconURL: SAKU_ICON,
    });

  if (portrait) profile.setThumbnail(portrait);

  await interaction.editReply({ embeds: [profile] });
}

// ⎯⎯ /culvert rankings ⎯⎯ //

const PAGE_SIZE = 10;
const PODIUM = 3;
const MEDALS = ["🥇", "🥈", "🥉"];

const NAV = EMOJIS.NAV;

const METRICS = {
  weekly: { label: "Weekly", field: "thisScore" },
  yearly: { label: "Yearly", field: "yearlyThis" },
};

// Classes come from the cached rankings metadata rather than a list written down here. MapleStory has
// well over forty jobs and gains more with every big patch, so anything hardcoded would be wrong
// within a year — and at 46 and counting it is already past the 25 option cap a choice list allows,
// which is why this is an autocomplete instead.
//
// Keyed with the shared normalizeName, not a plain toLowerCase: that collection folds l/1/i and o/0
// together, so lowercasing missed 73 of the 202 linked characters outright.
async function jobsByCharacter() {
  const metas = await characterMetaSchema.find({ job: { $ne: null } }, { name: 1, job: 1 }).lean();
  return new Map(metas.map((meta) => [normalizeName(meta._id), meta.job]));
}

// ⎯⎯ Helpers ⎯⎯ //

// Sorted entries for a metric: [{ c, value, rank }] descending by value.
function rankEntries(metric, chars) {
  const field = METRICS[metric].field;
  const list = chars.filter((c) => c[field] > 0).map((c) => ({ c, value: c[field] }));
  list.sort((a, b) => b.value - a.value);
  list.forEach((e, i) => (e.rank = i + 1));
  return list;
}

const fmtScore = (e) => `**${e.value.toLocaleString()}**`;

// Time until the current culvert week resets (Thursday 12:00 AM UTC).
function updatesIn(nextReset) {
  const now = dayjs().utc();
  const days = nextReset.diff(now, "day");
  if (days >= 1) return `${days} day${days > 1 ? "s" : ""}`;
  const hours = nextReset.diff(now, "hour");
  if (hours >= 1) return `${hours} hour${hours > 1 ? "s" : ""}`;
  const mins = nextReset.diff(now, "minute");
  return `${mins} minute${mins !== 1 ? "s" : ""}`;
}

// Only classes somebody in the guild actually plays, so the list stays short and can never go stale:
// a class nobody plays is not worth offering, and a brand new one appears the moment its metadata is
// cached.

async function rankingsAutocomplete(interaction) {
  const value = interaction.options.getFocused().toLowerCase();
  const [jobs, docs] = await Promise.all([
    jobsByCharacter(),
    culvertSchema.find({}, { "characters.name": 1 }).lean(),
  ]);

  const linked = docs.flatMap((doc) => (doc.characters ?? []).map((character) => normalizeName(character.name)));
  const classes = [...new Set(linked.map((name) => jobs.get(name)).filter(Boolean))]
    .filter((job) => job.toLowerCase().includes(value))
    .sort((a, b) => a.localeCompare(b))
    .slice(0, 25);

  await interaction.respond(classes.map((job) => ({ name: job, value: job }))).catch(() => {});
}

async function rankingsExecute(interaction) {
  const classOption = interaction.options.getString("class");
  await interaction.reply(textPanel("Loading rankings…"));

  const { lastReset, nextReset } = getResetDates();
  const thisWeek = lastReset;

  // One load of every character + the invoker's own names (for "you are here")
  const [allCharacters, mineDoc, jobs] = await Promise.all([
    getAllCharacters(),
    culvertSchema.findById(interaction.user.id, "characters").lean(),
    classOption ? jobsByCharacter() : Promise.resolve(new Map()),
  ]);
  const mineNames = new Set((mineDoc?.characters ?? []).map((c) => c.name.toLowerCase()));

  const everyone = allCharacters.map((c) => {
    const asc = [...c.scores].sort((a, b) => a.date.localeCompare(b.date));
    return {
      name: c.name,
      mine: mineNames.has(c.name.toLowerCase()),
      thisScore: asc.find((s) => s.date === thisWeek)?.score ?? 0,
      yearlyThis: asc.slice(-52).reduce((a, s) => a + s.score, 0),
    };
  });

  // The option is free text, so someone can type "adele" instead of picking "Adele" off the
  // dropdown. Resolved back to the spelling the game uses, from the same data the dropdown is built
  // from, so the header never echoes whatever case was typed.
  const className = classOption
    ? [...new Set(jobs.values())].find((job) => job.toLowerCase() === classOption.toLowerCase()) ?? classOption
    : null;

  // Filtering happens before ranking, so a class board reads 1..N within that class rather than
  // showing everyone's guild-wide position with the gaps left in.
  const chars = classOption
    ? everyone.filter((c) => jobs.get(normalizeName(c.name))?.toLowerCase() === classOption.toLowerCase())
    : everyone;

  if (classOption && !chars.length) {
    // Class comes from cached rankings data that fills in gradually, so "nobody" can also mean
    // "nobody looked up yet" — worth saying rather than showing an empty board.
    const known = everyone.filter((c) => jobs.has(normalizeName(c.name))).length;
    return interaction.editReply(
      textPanel(
        `No **${className}** characters are on the board.\n` +
          `-# Class is known for ${known}/${everyone.length} characters, so a very new one may not be recorded yet.`
      )
    );
  }

  // Ranked entries per metric are computed once, then cached for instant switching / paging
  const cache = new Map();
  const metricData = (metric) => {
    if (!cache.has(metric)) cache.set(metric, rankEntries(metric, chars));
    return cache.get(metric);
  };

  // A ranked character's page (podium ranks live on page 1). view() clamps to the real maxPage.
  const jumpPageFor = (metric) => {
    const mine = metricData(metric).find((e) => e.c.mine);
    if (!mine) return null;
    return mine.rank <= PODIUM ? 1 : Math.ceil((mine.rank - PODIUM) / PAGE_SIZE);
  };

  const state = { metric: "weekly", page: 1 };

  function view(disabled = false) {
    const entries = metricData(state.metric);
    const meta = METRICS[state.metric];
    const podium = entries.slice(0, PODIUM);
    const rest = entries.slice(PODIUM);
    const maxPage = Math.max(1, Math.ceil(rest.length / PAGE_SIZE));
    state.page = Math.min(Math.max(1, state.page), maxPage);
    const pageRows = rest.slice((state.page - 1) * PAGE_SIZE, state.page * PAGE_SIZE);
    const hasMine = entries.some((e) => e.c.mine);

    const podiumStr =
      podium
        .map((e, i) => `${MEDALS[i]} **${e.c.name}** · ${fmtScore(e)}${e.c.mine ? ` ${EMOJIS.STAR}` : ""}`)
        .join("\n") || "-# No scores submitted yet.";

    // With nobody on the board the podium line already says so, so the list section is left out.
    const listStr = pageRows.length
      ? pageRows
          .map((e) => `\`#${e.rank}\` ${e.c.name} · ${fmtScore(e)}${e.c.mine ? ` ${EMOJIS.STAR}` : ""}`)
          .join("\n")
      : podium.length
      ? "-# That's everyone!"
      : null;

    const context = state.metric === "weekly" ? `Week of ${formatWeek(thisWeek)}` : "Last 52 weeks";
    const footer = `Page ${state.page}/${maxPage} · Resets in ${updatesIn(nextReset)}`;

    const container = new ContainerBuilder()
      .setAccentColor(ACCENT)
      .addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
          `## Culvert Rankings${className ? `: ${className}` : ""}\n-# ${meta.label} · ${context}`
        )
      )
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(podiumStr))
      .addSeparatorComponents(new SeparatorBuilder());
    if (listStr) {
      container
        .addTextDisplayComponents(new TextDisplayBuilder().setContent(listStr))
        .addSeparatorComponents(new SeparatorBuilder());
    }
    container
      .addActionRowComponents(
        new ActionRowBuilder().addComponents(
          new StringSelectMenuBuilder()
            .setCustomId("rank_metric")
            .setDisabled(disabled)
            .addOptions(Object.entries(METRICS).map(([value, m]) => ({ label: m.label, value, default: value === state.metric })))
        )
      )
      .addActionRowComponents(
        new ActionRowBuilder().addComponents(
          new ButtonBuilder().setCustomId("rank_first").setEmoji(NAV.first).setStyle(ButtonStyle.Secondary).setDisabled(disabled || state.page === 1),
          new ButtonBuilder().setCustomId("rank_prev").setEmoji(NAV.prev).setStyle(ButtonStyle.Primary).setDisabled(disabled || state.page === 1),
          new ButtonBuilder().setCustomId("rank_next").setEmoji(NAV.next).setStyle(ButtonStyle.Primary).setDisabled(disabled || state.page === maxPage),
          new ButtonBuilder().setCustomId("rank_last").setEmoji(NAV.last).setStyle(ButtonStyle.Secondary).setDisabled(disabled || state.page === maxPage),
          new ButtonBuilder().setCustomId("rank_jump").setLabel("Jump to Me").setStyle(ButtonStyle.Success).setDisabled(disabled || !hasMine)
        )
      )
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(`-# ${footer}`));

    return { components: [container], flags: MessageFlags.IsComponentsV2 };
  }

  const message = await interaction.editReply(view());
  const collector = message.createMessageComponentCollector({ idle: 120_000, time: 14 * 60 * 1000 }); // the token, and with it the end handler, dies at 15 minutes

  collector.on("collect", async (i) => {
    try {
      if (i.user.id !== interaction.user.id) {
        return i.reply({ content: "This isn't your rankings panel. Run `/culvert rankings` for your own.", flags: MessageFlags.Ephemeral }).catch(() => {});
      }

      // Ack first; a stale panel or gateway latency can expire the interaction (10062) — bail quietly
      try {
        await i.deferUpdate();
      } catch {
        return;
      }

      // view() clamps state.page to [1, maxPage], so nav can freely over/undershoot
      if (i.customId === "rank_metric") {
        state.metric = i.values[0];
        state.page = 1;
      } else if (i.customId === "rank_first") state.page = 1;
      else if (i.customId === "rank_prev") state.page -= 1;
      else if (i.customId === "rank_next") state.page += 1;
      else if (i.customId === "rank_last") state.page = Infinity;
      else if (i.customId === "rank_jump") state.page = jumpPageFor(state.metric) ?? state.page;

      await i.editReply(view());
    } catch (err) {
      log.error("CULVERT", "/culvert rankings interaction failed", err);
    }
  });

  collector.on("end", async () => {
    try {
      await interaction.editReply(view(true));
    } catch {
      // message may have been deleted
    }
  });
}
// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

const EXECUTE = {
  gpq: gpqExecute,
  graph: graphExecute,
  graphcolor: graphColorExecute,
  profile: profileExecute,
  rankings: rankingsExecute,
};

// graphcolor takes no options, so it has nothing to complete.
const AUTOCOMPLETE = {
  gpq: gpqAutocomplete,
  graph: everyCharacterAutocomplete,
  profile: everyCharacterAutocomplete,
  rankings: rankingsAutocomplete,
};

module.exports = {
  culvert: true,
  // exported for tests/graphWeeks.js
  applyCap,
  viewCap,
  data: new SlashCommandBuilder()
    .setName("culvert")
    .setDescription("Culvert scores, graphs and the leaderboard")
    .addSubcommand((sub) =>
      sub
        .setName("gpq")
        .setDescription("Log your culvert score for this week")
        .addIntegerOption((option) =>
          option
            .setName("score")
            .setDescription("The score to be logged")
            .setRequired(true)
            .setMinValue(0)
            .setMaxValue(MAX_SCORE)
        )
        .addStringOption((option) =>
          option
            .setName("character")
            .setDescription("The character that the score will be logged to")
            .setRequired(false)
            .setAutocomplete(true)
        )
    )
    .addSubcommand((sub) =>
      sub
        .setName("graph")
        .setDescription("View the interactive progression graph of a character")
        .addStringOption((option) =>
          option
            .setName("character")
            .setDescription("The character to graph (defaults to your own)")
            .setRequired(false)
            .setAutocomplete(true)
        )
    )
    .addSubcommand((sub) =>
      sub.setName("graphcolor").setDescription("Change the color of your progression graph area")
    )
    .addSubcommand((sub) =>
      sub
        .setName("profile")
        .setDescription("View the culvert profile of a character")
        .addStringOption((option) =>
          option
            .setName("character")
            .setDescription("The character to view (defaults to your own)")
            .setRequired(false)
            .setAutocomplete(true)
        )
    )
    .addSubcommand((sub) =>
      sub
        .setName("rankings")
        .setDescription("View the interactive culvert leaderboard")
        .addStringOption((option) =>
          option
            .setName("class")
            .setDescription("Only rank characters of this class")
            .setRequired(false)
            .setAutocomplete(true)
        )
    ),

  async execute(interaction) {
    return EXECUTE[interaction.options.getSubcommand()](interaction);
  },

  async autocomplete(interaction) {
    return AUTOCOMPLETE[interaction.options.getSubcommand()]?.(interaction);
  },
};

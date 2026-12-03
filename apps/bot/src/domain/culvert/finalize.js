const fs = require("node:fs");
const path = require("node:path");
const dayjs = require("dayjs");
const culvertSchema = require("../../schemas/culvertSchema.js");
const weekSchema = require("../../schemas/weekSchema.js");
const { getResetDates } = require("./utils.js");
const { log } = require("../../lib/log.js");

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
// Finalizing a week: checking who has no score, then freezing the week's snapshot. /finalize and the
// webapp's finalize route each had their own copy, and the bot's had stopped setting finalizedAt or
// writing the action log.

/**
 * Who a week is still waiting on, how many it counts, and the snapshot it would freeze.
 *
 * A character who joined after a past week was not in the guild for it, so they are neither missing
 * nor part of its total. They used to be left out of "missing" but still counted, which made every
 * later joiner read as a submitted score.
 *
 * @param {Array<{name: string, memberSince: string, scores: Array}>} characters
 * @param {string} week - The week's Wednesday, YYYY-MM-DD.
 * @param {string} reset - This week's Wednesday: anyone linked by now is expected in it.
 * @returns {{missed: string[], submitted: number, total: number, scores: Array<{name: string, score: number}>}}
 */
function planFinalize(characters, week, reset) {
  const missed = [];
  const scores = [];
  let total = 0;

  for (const character of characters ?? []) {
    const name = typeof character.name === "string" ? character.name.trim() : "";
    if (!name) continue;

    const entry = (character.scores ?? []).find((score) => score.date === week);
    const joinedLater = week !== reset && dayjs(character.memberSince).isAfter(week);
    if (!entry && joinedLater) continue;

    total++;
    if (entry) scores.push({ name: character.name, score: entry.score });
    else missed.push(character.name);
  }

  scores.sort((a, b) => b.score - a.score);
  return { missed, submitted: scores.length, total, scores };
}

const loadCharacters = async () =>
  (await culvertSchema.find({}, { characters: 1 }).lean()).flatMap((doc) => doc.characters ?? []);

/**
 * @param {string} week
 * @returns {Promise<{missed: string[], submitted: number, total: number, scores: Array}>}
 */
async function checkMissing(week) {
  return planFinalize(await loadCharacters(), week, getResetDates().reset);
}

/**
 * Freeze a week's snapshot, unless someone is still missing and override is off.
 *
 * @param {string} week
 * @param {Object} options
 * @param {boolean} [options.override] - Finalize even with scores missing.
 * @param {(data: Object[]) => Promise<string>} options.backup - Keeps a copy of the whole roster first
 *   and names it for the log.
 * @param {(entry: {action: string, target: string, details: string, category: string}) => Promise} options.log
 * @returns {Promise<Object>} - The plan, plus finalized, overrideUsed and the backup's name.
 */
async function finalizeWeek(week, { override = false, backup, log }) {
  const plan = await checkMissing(week);
  if (plan.missed.length > 0 && !override) return { finalized: false, ...plan };

  const backupName = await backup(await culvertSchema.find({}).lean());
  const overrideUsed = plan.missed.length > 0;

  await weekSchema.findOneAndUpdate(
    { week },
    {
      week,
      finalized: true,
      override: overrideUsed,
      submitted: plan.submitted,
      total: plan.total,
      scores: plan.scores,
      finalizedAt: new Date(),
    },
    { upsert: true }
  );

  await log({
    action: "Finalize Scores",
    target: `Week of ${week}`,
    details: `${plan.submitted}/${plan.total} scores submitted for week of ${week} | Backup: ${backupName}${overrideUsed ? " | Override: true" : ""}`,
    category: "finalize",
  });

  return { finalized: true, overrideUsed, backupName, ...plan };
}

// ⎯⎯ Roster dumps ⎯⎯ //

// Finalizing from the panel writes the whole roster to the bot host first. Only the newest are kept
// (decision 26); anything else in the folder is never touched.
const ROSTER_DUMPS_KEPT = 10;
const ROSTER_DUMP = /^saku_culvert_\d{4}-\d{2}-\d{2}_(\d+)\.json$/;

/**
 * The roster dumps to remove so only the newest `keep` remain, newest judged by the time in each
 * file's own name. Names that are not roster dumps are never listed. Pure.
 *
 * @param {string[]} names - Every file name in the folder.
 * @param {number} [keep]
 * @returns {string[]}
 */
function dumpsToPrune(names, keep = ROSTER_DUMPS_KEPT) {
  return names
    .map((name) => ({ name, at: Number(ROSTER_DUMP.exec(name)?.[1]) }))
    .filter((dump) => Number.isFinite(dump.at))
    .sort((a, b) => b.at - a.at || b.name.localeCompare(a.name))
    .slice(keep)
    .map((dump) => dump.name);
}

/**
 * Write a week's roster dump into `dir`, then prune the folder to the newest dumps. A failed prune is
 * logged and never fails the finalize that asked for the dump.
 *
 * @param {string} dir
 * @param {string} week
 * @param {Object[]} data
 * @returns {string} - The dump's file name, for the action log.
 */
function writeRosterDump(dir, week, data) {
  const name = `saku_culvert_${week}_${Date.now()}.json`;
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, name), JSON.stringify(data, null, 2), "utf-8");
  try {
    // Files only: a folder that happens to carry a dump's name is neither counted nor touched.
    const files = fs.readdirSync(dir, { withFileTypes: true }).filter((entry) => entry.isFile()).map((entry) => entry.name);
    for (const old of dumpsToPrune(files)) fs.unlinkSync(path.join(dir, old));
  } catch (error) {
    log.error("CULVERT", "Could not prune old roster dumps", error?.message ?? error);
  }
  return name;
}

module.exports = { planFinalize, checkMissing, finalizeWeek, ROSTER_DUMPS_KEPT, dumpsToPrune, writeRosterDump };

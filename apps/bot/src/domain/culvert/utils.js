const axios = require("axios");
const culvertSchema = require("../../schemas/culvertSchema.js");
const dayjs = require("dayjs");
const utc = require("dayjs/plugin/utc");
dayjs.extend(utc);

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

// Names used to be interpolated straight into a regex, so anything containing regex syntax either
// matched the wrong character ("a.b" matches "axb") or threw and took the command down with it
// ("Jo(n" is an unterminated group).
const REGEX_CHARS = /[.*+?^${}()|[\]\\]/g;
const escapeRegex = (value = "") => String(value).replace(REGEX_CHARS, "\\$&");

// The highest score in this database is a little over 1.1 million, so this is roughly double the real
// ceiling: high enough never to reject a genuine score, low enough that a fat-fingered extra digit is
// caught before it skews the guild median and every graph that reads it.
const MAX_SCORE = 2000000;

// The official rankings, which is where a character's real capitalisation, class and level come from.
// This query string was written out in five separate files — /character, /culvert profile, Saku's chat, and
// two API routes — so the day Nexon changes it, five things break and four of them are somewhere
// nobody thought to look. Each caller still applies its own timeout and reads its own fields, because
// those genuinely differ; only the address is shared.
//
// Callers must treat an empty `ranks` array as "not found": the API answers 200 for a name that does
// not exist, so a rejected promise is not the miss signal.
const RANKINGS_URL = (name) =>
  `https://www.nexon.com/api/maplestory/no-auth/ranking/v2/na?type=overall&id=legendary&reboot_index=1&page_index=1&character_name=${encodeURIComponent(name)}`;

// The human-facing page for the same character, for linking out to.
const RANKINGS_PAGE = (name) =>
  `https://www.nexon.com/maplestory/rankings/north-america/overall-ranking/legendary?world_type=heroic&search_type=character-name&search=${encodeURIComponent(name)}`;

// Every rankings lookup (/culvert profile, /character, the public rankings route, the webapp's character
// create and Saku's class and level lookup) shares one throttle and one cache, so no mix of them can
// burst Nexon, which 403s on bursts (decision 31). Saku's own Mongo cache of class and level sits on top
// of this one and is unchanged; this one also holds the image and rank the other callers need.
const RANKINGS_GAP_MS = 400;
const RANKINGS_QUEUE_MAX = 8;
const RANKINGS_FOUND_TTL_MS = 3 * 60 * 60 * 1000;
const RANKINGS_MISS_TTL_MS = 5 * 60 * 1000;

const rankingsCache = new Map();
const rankingsInFlight = new Map();
let rankingsTail = Promise.resolve();
let rankingsWaiting = 0;
let rankingsLastAt = 0;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const rankingsBusy = () => Object.assign(new Error("The rankings are busy, try again in a moment"), { busy: true });

// The HTTP client's timeout only fires when the socket goes quiet, so a reply that trickles a byte at a
// time could hold the one-at-a-time queue for as long as it liked. Each lookup gets its own clock too,
// and running out of it reads as busy, the same "try again" a full queue gives.
async function withinLimit(task, limitMs) {
  const controller = new AbortController();
  let timer;
  const limit = new Promise((_, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      reject(rankingsBusy());
    }, limitMs);
  });
  try {
    return await Promise.race([task(controller.signal), limit]);
  } finally {
    clearTimeout(timer);
  }
}

// One request at a time, at least RANKINGS_GAP_MS apart. A long queue fails at once instead of
// leaving someone waiting behind it; callers already treat a rejection as "try again".
async function throttledRankings(task, limitMs) {
  if (rankingsWaiting >= RANKINGS_QUEUE_MAX) {
    throw rankingsBusy();
  }
  rankingsWaiting++;
  const previous = rankingsTail;
  let release;
  rankingsTail = new Promise((resolve) => (release = resolve));
  try {
    await previous;
    const wait = rankingsLastAt + RANKINGS_GAP_MS - Date.now();
    if (wait > 0) await sleep(wait);
    rankingsWaiting--;
    return await withinLimit(task, limitMs);
  } finally {
    rankingsLastAt = Date.now();
    release();
  }
}

/**
 * Every entry the rankings hold for a name, empty when it is not ranked. Rejects when Nexon cannot be
 * reached, or `busy` when the queue is full or the request ran past its time limit, so callers can tell
 * "no such character" from "try again". A found row is reused for hours and a miss for minutes; a
 * failure is never cached.
 *
 * @param {string} name - The character name to look up.
 * @param {{timeout?: number, headers?: Object}} [options] - `timeout` is also the whole request's hard limit.
 * @returns {Promise<Object[]>}
 */
async function lookupRankings(name, { timeout = 10000, headers } = {}) {
  const key = String(name ?? "").toLowerCase();
  const cached = rankingsCache.get(key);
  if (cached && Date.now() < cached.until) return cached.ranks;
  if (rankingsInFlight.has(key)) return rankingsInFlight.get(key);

  const request = (async () => {
    try {
      const ranks = await throttledRankings(
        async (signal) => (await axios.get(RANKINGS_URL(name), { timeout, headers, signal })).data?.ranks ?? [],
        timeout
      );
      rankingsCache.set(key, { ranks, until: Date.now() + (ranks.length ? RANKINGS_FOUND_TTL_MS : RANKINGS_MISS_TTL_MS) });
      return ranks;
    } finally {
      rankingsInFlight.delete(key);
    }
  })();
  rankingsInFlight.set(key, request);
  return request;
}

const clearRankingsCache = () => rankingsCache.clear();

/**
 * The key a character name is stored under in the cached rankings metadata.
 *
 * Deliberately lossy: it folds the characters people routinely mistake for one another in a name, so
 * a lookup still lands when someone types Rally for RaIly. Anything reading that collection has to key
 * through this exact function — a plain toLowerCase() misses 73 of the 202 names currently linked.
 *
 * @param {string} name - The character name to normalize.
 * @returns {string} - The normalized key.
 */

function normalizeName(name) {
  return String(name ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[il1|!]/g, "i")
    .replace(/[o0]/g, "o");
}

/**
 * Build a case-insensitive exact match for a character name.
 *
 * @param {string} characterName - The character name to match.
 * @returns {Object} - A MongoDB query fragment.
 */

const nameMatch = (characterName) => ({
  $regex: `^${escapeRegex(characterName)}$`,
  $options: "i",
});

/**
 * Check if a character has a submitted score on the given date
 *
 * @param {string} characterName - The character name to be used for the query.
 * @param {string} scoreDate - The date to check for scores
 * @returns {Promise<boolean>} - Whether a score already exists for that week.
 */

async function isScoreSubmitted(characterName, scoreDate) {
  return Boolean(
    await culvertSchema.exists({
      characters: {
        $elemMatch: {
          name: nameMatch(characterName),
          "scores.date": scoreDate,
        },
      },
    })
  );
}


/**
 * Gets a list of all currently linked characters
 */

async function getAllCharacters() {
  return await culvertSchema.aggregate([
    {
      $unwind: "$characters",
    },
    {
      $replaceRoot: { newRoot: "$characters" },
    },
  ]);
}


/**
 * Gets the current reset and last reset dates based on Thursday 12:00 AM UTC.
 *
 * Worked out from the weekday rather than with a Thursday week start, which needs dayjs's global
 * locale changed and would quietly move every other startOf("week") in the process.
 *
 * @param {Date|string|Object} [now] - The moment to read the weeks from; defaults to now.
 * @returns {Object} An object containing the current reset, last reset and next reset dates.
 */

function getResetDates(now = undefined) {
  const today = dayjs.utc(now).startOf("day");
  const thursday = today.subtract((today.day() + 3) % 7, "day");

  return {
    reset: thursday.subtract(1, "day").format("YYYY-MM-DD"),
    lastReset: thursday.subtract(8, "day").format("YYYY-MM-DD"),
    nextReset: thursday.add(7, "day"),
  };
}

/**
 * Whether a date can key a culvert week: a real YYYY-MM-DD, a Wednesday, and not a week still to
 * come. A score under any other key is invisible to the graphs and to finalize.
 *
 * @param {string} date - The week date as given.
 * @param {Date|string|Object} [now] - The moment "still to come" is measured from.
 * @returns {{valid: boolean, reason?: "format"|"weekday"|"future"}}
 */

function validWeek(date, now = undefined) {
  const text = String(date ?? "");
  const day = dayjs.utc(text);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text) || !day.isValid() || day.format("YYYY-MM-DD") !== text) {
    return { valid: false, reason: "format" };
  }
  if (day.day() !== 3) return { valid: false, reason: "weekday" };
  if (text > getResetDates(now).reset) return { valid: false, reason: "future" };
  return { valid: true };
}

/**
 * A week as people say it: "Nov 25", with the year only when it is not this year ("Dec 31, 2025").
 * Read and written in UTC, so a week never shifts a day in a zone west of UTC (decision 53).
 * Only for what Saku writes for people; week options and stored dates stay YYYY-MM-DD.
 *
 * @param {string|Date|Object} week - The week's Wednesday, usually as stored ("YYYY-MM-DD").
 * @param {Date|string|Object} [now] - The moment "this year" is read from; defaults to now.
 * @returns {string}
 */

function formatWeek(week, now = undefined) {
  const day = dayjs.utc(week);
  if (!day.isValid()) return String(week ?? "");
  return day.year() === dayjs.utc(now).year() ? day.format("MMM D") : day.format("MMM D, YYYY");
}

module.exports = {
  formatWeek,
  MAX_SCORE,
  escapeRegex,
  lookupRankings,
  clearRankingsCache,
  RANKINGS_GAP_MS,
  RANKINGS_QUEUE_MAX,
  validWeek,
  normalizeName,
  nameMatch,
  RANKINGS_URL,
  RANKINGS_PAGE,
  isScoreSubmitted,
  getAllCharacters,
  getResetDates,
};

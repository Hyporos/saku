const culvertSchema = require("../../schemas/culvertSchema.js");
const dayjs = require("dayjs");
const utc = require("dayjs/plugin/utc");
const updateLocale = require("dayjs/plugin/updateLocale");
dayjs.extend(utc);
dayjs.extend(updateLocale);

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

// Names used to be interpolated straight into a regex, so anything containing regex syntax either
// matched the wrong character ("a.b" matches "axb") or threw and took the command down with it
// ("Jo(n" is an unterminated group).
const REGEX_CHARS = /[.*+?^${}()|[\]\\]/g;

// Letters from any script plus decimal digits, and nothing else. This was an ASCII-only pattern, on
// the assumption that MapleStory names are alphanumeric — they are not. Beár is a real level 291
// character on the Heroic rankings and the API answers for that exact name, so /character link and
// /character rename rejected a legitimate member before the rankings lookup that would have confirmed
// them ever ran, with an error that read as though the member had typed their own name wrong.
//
// It stays a whitelist rather than becoming a blocklist because every name reaching it is about to be
// interpolated into a Mongo regex, a rankings URL and Discord markdown. Excluding whitespace and
// punctuation outright is what keeps all three safe; the rankings lookup afterwards is what decides
// whether the name is real.
const VALID_NAME = /^[\p{L}\p{Nd}]{2,13}$/u;

/**
 * The one form of a name that is safe to compare, look up and store.
 *
 * An accented name arrives composed or decomposed depending on where it was typed or pasted from, and
 * the two are different strings. Decomposed, "Beár" is five code points ending in a combining acute:
 * it fails the letter class, it counts as five characters against the length limit, and Nexon answers
 * `totalCount: 0` for it while answering for the composed form. Every one of those is a wrong answer
 * for the same name, so composing is the first thing that happens to it.
 *
 * @param {string} name - A character name as typed, pasted or read from an API.
 * @returns {string} - The NFC form, or an empty string for a missing name.
 */
const canonicalName = (name) => String(name ?? "").normalize("NFC");

/**
 * Whether a name can be written to the roster at all.
 *
 * @param {string} name - A character name as typed.
 * @returns {boolean}
 */
const isValidCharacterName = (name) => VALID_NAME.test(canonicalName(name));

// The official rankings, which is where a character's real capitalisation, class and level come from.
// This query string was written out in five separate files — /character, /profile, Saku's chat, and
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

/**
 * The key a character name is stored under in the cached rankings metadata.
 *
 * Deliberately lossy: it folds the characters people routinely mistake for one another in a name, so
 * a lookup still lands when someone types Rally for RaIly. Anything reading that collection has to key
 * through this exact function — a plain toLowerCase() misses 73 of the 202 names currently linked.
 *
 * NOT unique per character. It strips accents, and accented names are real (Beár and bear are two
 * different level 290+ characters), so distinct roster entries can fold to one key. It is fine for
 * "did the user probably mean this name", which is all the OCR matcher asks of it. It is wrong as an
 * identity: characterMetaSchema uses it as _id, so such a pair shares one cached class and level row
 * and the later fetch overwrites the earlier one.
 *
 * @param {string} name - The character name to normalize.
 * @returns {string} - A lookup key, which may be shared by more than one character.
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
  $regex: `^${String(characterName).replace(REGEX_CHARS, "\\$&")}$`,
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
 * @returns {Object} An object containing the current reset, last reset and next reset dates.
 */

function getResetDates() {
  dayjs.updateLocale("en", {
    weekStart: 4, // Week starts on Thursday 12:00 AM UTC
  });

  const reset = dayjs()
    .utc()
    .startOf("week")
    .subtract(1, "day")
    .format("YYYY-MM-DD");

  const lastReset = dayjs()
    .utc()
    .startOf("week")
    .subtract(8, "day")
    .format("YYYY-MM-DD");

  const nextReset = dayjs().utc().startOf("week").add(7, "day");

  return { reset, lastReset, nextReset };
}

module.exports = {
  normalizeName,
  canonicalName,
  isValidCharacterName,
  nameMatch,
  RANKINGS_URL,
  RANKINGS_PAGE,
  isScoreSubmitted,
  getAllCharacters,
  getResetDates,
};

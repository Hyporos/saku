const { CLASS_SKILLS } = require("./gameData.js");
const { log } = require("../../lib/log.js");

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
// The fabrication guards: numbers and names in a reply checked against what the turn actually looked up,
// plus the trims that run on every reply. Pure text functions, so tests/guardUnit.js can drive them.

// Culvert numbers are the thing people actually check, and inventing one costs more trust than any
// answer is worth, so every number in a reply has to trace back to a tool result, this person's own
// message, or something taught in the prompt. A labeled guess is allowed to survive the retry.
//
// Both sides get tokenised into whole numbers rather than substring matched: substring matching made
// 42% of two digit numbers "verified" by pure coincidence (12 hides inside 112,771), which is exactly
// how "12 Adeles" used to pass. The channel log is deliberately NOT evidence, so a member claiming a
// score in chat can't launder it into something Saku states as fact.
const numberTokens = (text) => new Set((String(text).match(/\d[\d,]*/g) ?? []).map((n) => n.replace(/,/g, "")));

// Big figures are always checked. Small ones only when they count a named thing, which in practice
// means a capitalised plural ("12 Adeles", "10 Superior Item Crystals") or one of the roster words.
// Lowercase plurals are left alone because they're units: 22 stars, 2 minutes, 11 minutes, 3 eggs.
// The lookbehind keeps version numbers out. "V.270 Known Issues" parses as 270 of a thing called
// Issues, and once counts had to be attached to their noun that started flagging every news reply
// with a patch number in it, which is all of them. A number behind a "v." is a name, not a quantity.
// (?<!\d) stops it starting midway through a number: without it, blocking "v.270" just made the
// engine shift one digit right and match "70 Known Issues" instead.
// The apostrophe is deliberately NOT in the noun's character class: with it, a possessive name reads
// as a plural, so "Rally scored 304,130 against Ingest's 220,224" parsed as a count of "Ingests" and
// flagged a score that had been looked up. Plural class names never carry an apostrophe anyway.
const COUNTED_RE = /(?<![vV]\.)(?<!\d)(\d[\d,]*)(?:\s+[A-Za-z][\w'()-]*){0,3}\s+([A-Z][\w()-]*s|members?|characters?|players?|people|mules?|folks)\b/g;

// A capitalised plural names something that appears verbatim in the tool data: "Adeles" is the job
// "Adele", "Bishops" is "Bishop". For those, the number has to sit NEXT TO that thing in the evidence,
// not merely somewhere in it. Existence alone was not enough: the roster has 20 Adeles and no class
// at all has 16, yet "16 Adeles" passed the guard roughly one time in three because some unrelated 16
// was in the payload. Generic collective words are exempt, because tool results say "count", never
// "members", so proximity would fail on perfectly good answers.
const GENERIC_COUNTED = /^(members?|characters?|players?|people|mules?|folks)$/i;
// Deliberately lopsided. Tool results name a thing and then give its number ({"job":"Adele","count":20}),
// so the name is behind the number, never far ahead of it. A symmetric window is worse than useless
// here: entries sit ~25 characters apart, so looking forward just finds the NEXT entry's name and
// waves through "32 Adeles", where 32 is the Night Walker count sitting immediately before Adele's.
const COUNTED_LOOKBACK = 60;
const COUNTED_LOOKAHEAD = 8;

function countedNearby(number, noun, evidence) {
  const stem = noun.replace(/s$/i, "").toLowerCase();
  if (stem.length < 3) return true;
  const hay = evidence.toLowerCase();
  for (const hit of hay.matchAll(new RegExp(`(?<!\\d)${number}(?!\\d)`, "g"))) {
    const from = Math.max(0, hit.index - COUNTED_LOOKBACK);
    if (hay.slice(from, hit.index + COUNTED_LOOKAHEAD).includes(stem)) return true;
  }
  return false;
}

// Percentages get checked too. "30% off stars this Sunday" is the shape an invented event takes, and
// a real rate almost always came from a tool result or the notes, so it'll be in the evidence.
const PERCENT_RE = /(\d[\d,]*)\s*%/g;

// Predictions are allowed to carry made up numbers as long as they read as guesses, which is exactly
// what the corrective round would leave behind, so skip the round entirely when it already reads that way.
const HEDGED_RE = /\b(guess|guessing|estimate|estimating|rough(ly)?|ballpark|about|around|probably|prediction|predict|i'?d say|if .{0,20}keeps?)\b/i;

// Field and tool names are for reading, not for saying. Telling the model that in the prompt isn't
// enough, since naming the fields is what makes it echo them, so catch leaks after the fact.
const INTERNALS_RE =
  /\b(openWeek\w*|lastCompletedWeek\w*|recentAverage|recentLow|recentHigh|personalBest|weeklyRank|weeklyOutOf|weeksSubmitted|totalWeeksTracked|yearlyTotal|memberSince|classDataCoverage|jobFilter|personFilter|sortedBy|totalRanked|fromRank|weeksAgo|nearPB|currentStreak|longestStreak|charactersInClass|loggedInClass|class(?:Average|Median|Low|High|Top)|guild(?:Average|Median|Logged)|unresolvedJobs|getCharacter|getMyProfile|getRankings|findCharacters|getGuildComposition|getClassBenchmark|searchMapleStory|getGuildStats|getWallOfShame|recallNotes|searchChannel)\b/g;

// Names get the same treatment as numbers, because an invented character name is worse than an
// invented score: it sends people hunting for someone who does not exist, and it survived the numeric
// guard twice ("Riku", then "Kaelen", for a Mihile actually called mobibo). A capitalised word that
// appears nowhere in the prompt, the person's own message, or any tool result this turn was invented.
// The prompt is 20k characters of game vocabulary, so real bosses, classes, items and areas are
// already covered by it, and anything a search turned up is in the tool results.
// The tools whose answers name real people, and the question shapes that ask for one. Together these
// decide whether the name guard runs at all.
const ROSTER_TOOLS = new Set([
  "getCharacter",
  "getMyProfile",
  "findCharacters",
  "getRankings",
  "getGuildComposition",
  "getClassBenchmark",
  "getGuildStats",
  "getWallOfShame",
]);
const ROSTER_ASK = /\b(who|whose|which member|which of us|our only|name the|roster|guild member|in the guild|plays)\b/i;

const NAME_RE = /\b[A-Z][A-Za-z0-9'’_-]{2,}\b/g;
const NAME_STOPWORDS = new Set(
  ("The This That There They Their Them Then These Those With What When Where Which While Who Whose Your You And But For Not Are Was Were Have Has Had Will Would Should Could Can May Might Just Only Also Actually Honestly Probably Maybe Yeah Yes Nope Sure Okay Nice Good Great Well Right Sorry Thanks Hey Its One Two Three Both All Any Some Every Each Still Even Ever Never Always Because Since After Before About Above Below Into Over Under Between Across Around Looks Sounds Give Take Come Went Got Get Let Make Made Want Need Know Think Say Said Tell Told Ask Asked Run Ran Keep Kept Put Set Try Tried Use Used Doing Done Going Here Now Today Tomorrow Yesterday Week Weeks Day Days Time Times Something Someone Anything Anyone Nothing Everyone Everything Guild Server Bot Discord Easy Normal Hard Chaos Extreme Hell Boss Class Level Score Week Culvert Maple MapleStory We Our Ours Ourselves She Him His Her Hers Mine Yours Theirs Yeah Nah Lol Btw " +
    // Sentence openers and connectives. A capitalised word at the start of a sentence is not a name,
    // and these were costing a sentence its place over the word "Ultimately". Fight
    // scenes in particular are built out of exactly these.
    "Ultimately Eventually Finally Suddenly Immediately Instantly Meanwhile Moments Once Soon Later Afterwards Initially Originally Currently Recently Lately Previously " +
    "Overall Basically Essentially Technically Realistically Frankly Truthfully Admittedly Apparently Clearly Obviously Certainly Definitely Absolutely Surprisingly Interestingly Thankfully Fortunately Unfortunately Sadly Luckily Hopefully " +
    "However Although Though Whereas Despite Regardless Otherwise Nevertheless Nonetheless Besides Anyway Anyhow Similarly Likewise Additionally Furthermore Moreover Consequently Therefore Thus Hence Instead Rather Meanwhile " +
    "Unless Until Whenever Wherever Whatever Whoever Whether Perhaps Possibly Presumably Seemingly Arguably Naturally Ideally Typically Usually Generally Normally Mostly Largely Roughly Approximately Nearly Almost Barely Hardly Simply Merely Purely Truly Really Very Quite Pretty Fairly Slightly Somewhat Enough Plenty Loads Tons " +
    "Both Neither Either Each Another Others Everybody Nobody Somebody Anybody Everywhere Nowhere Somewhere Anywhere " +
    "Meet Meets Met Open Opens Opened Close Closes Closed Land Lands Landed Hit Hits Drop Drops Dropped Lock Locks Locked Pin Pins Pinned Dodge Dodges Dodged Weave Weaves Weaved Chain Chains Chained Burst Bursts Cast Casts Wins Win Won Lose Loses Lost Takes Took Beat Beats Beaten " +
    // Imperative openers and prepositions that start advice sentences. "Focus on your dailies" and
    // "Outside of that" were both flagged as invented names.
    "Focus Outside Inside Start Starting Stick Check Checking Grab Push Farm Farming Clear Clearing Watch Head Aim Save Spend Build Upgrade Prioritize Prioritise Remember Consider Expect Depending Assuming Beyond Without Within During Against Toward Towards Alongside Whichever Plan Plus Skip Avoid Focusing Keeping Running Grinding Leveling Bossing Cubing Starforcing Otherwise Also Alternatively Second Third First Next Last Finally Lastly " +
    // Gerunds opening a sentence. "Catching up to Rally is a tall order" was flagged as a person and
    // cost the whole sentence, which happened to be the one carrying the real looked-up figure.
    "Catching Chasing Closing Landing Timing Weaving Pushing Climbing Staying Getting Making Taking Coming Going Looking Trying Working Playing Talking Thinking Saving Spending Holding Waiting Hitting Dropping Picking Setting Moving Bringing Turning Winning Losing Beating Sitting Standing Judging Comparing Counting Adding Stacking Swapping Rolling Tapping " +
    // Scene furniture in fight write-ups. These are map and terrain words, never character names, and
    // "Royal Library" cost a sentence of an otherwise clean fight.
    "Royal Library Palace Temple Ruins Altar Bridge Tower Gate Hall Forest Cavern Peak Plaza Square Arena Field Garden Shrine Sanctuary Chamber Corridor Platform Ledge Rooftop Courtyard Vault Depths Summit Grove Ridge " +
    // Dates. Weeks are stored and returned as ISO ("2026-07-22"), so a month named in prose appears
    // nowhere in the evidence and every reply mentioning one was a fabrication as far as the guard
    // was concerned. "The gap between first and tenth for the week of July 22" lost its whole answer
    // to this, which is the worst possible outcome now that a cut is the only action taken.
    "January February March April June July August September October November December " +
    "Jan Feb Mar Apr Jun Jul Aug Sep Sept Oct Nov Dec " +
    "Monday Tuesday Wednesday Thursday Friday Saturday Sunday Mon Tue Tues Wed Thu Thur Thurs Fri Sat Sun").split(
    " "
  )
);

// Class and skill names are game vocabulary, never invented people. Taken straight from CLASS_SKILLS
// so the list cannot drift from the one fight scenes are built on. Two separate failures needed this:
// MAPLE_KNOWLEDGE only names about half the classes in passing, so "Mihile" was a fabricated person
// the moment no tool result returned it, and a fight scene is written almost entirely out of skill
// names ("Dominion", "Aether Bloom", "Silhouette Mirage"), each of which cost a sentence whenever the
// scene reached for one the two fighters' own lists didn't happen to contain.
for (const [job, skills] of Object.entries(CLASS_SKILLS)) {
  for (const word of `${job} ${skills}`.split(/[^A-Za-z]+/)) if (word.length >= 3) NAME_STOPWORDS.add(word);
}
// The rest of a fight scene's furniture: stage directions rather than anything a person could be.
for (const word of ("Mirror Image Echo Afterimage Clone Shadow Silhouette Barrier Shield Bind Stun Iframe Origin Ultimate Burst Window Opening Counter Parry Dodge Roll Knockback Platform Ledge Arena Ring Round Phase Opener Finisher Combo Rotation Cooldown Potion Buff Debuff " +
  // Weapons, which a fight scene names constantly. Adele's ethereal Swords cost a sentence.
  "Sword Swords Blades Spear Spears Bow Bows Claw Claws Staff Wand Dagger Daggers Gun Guns Cannon Fan Fans Whip Katana Axe Mace Knuckle Gauntlet Scythe Polearm Bowgun Crossbow").split(" ")) {
  NAME_STOPWORDS.add(word);
}

// A capitalised word that ONLY ever opens a sentence carries no signal, because English capitalises
// the first word whatever it is. That one position produced every false positive worth chasing:
// "Ultimately", "Catching", "Focus", "Outside", "Typical", each costing a sentence, and the hand
// written stopword list was never going to close on an open class of ordinary English.
//
// The trade this accepts: an invented name that appears ONLY as a sentence opener is no longer
// caught. It is a narrow miss, because a fabricated character is answering "who is X" and lands
// after the verb ("our only Mihile is Kaelen", "that would be Kaelen"), where the capital means
// something. Measured across 125 test turns the score was 0 real sentence-initial fabrications
// against 8 ordinary words cut, so this is the cheaper side of the trade by a wide margin.
function sentenceOpeners(prose) {
  const openers = new Set();
  const inner = new Set();
  for (const sentence of prose.split(/(?<=[.!?])\s+|\n+/)) {
    const trimmed = sentence.trim();
    let first = true;
    for (const word of trimmed.match(NAME_RE) ?? []) {
      if (first && trimmed.startsWith(word)) openers.add(word);
      else inner.add(word);
      first = false;
    }
  }
  for (const word of inner) openers.delete(word); // appears mid-sentence somewhere too, so it counts
  return openers;
}

function unsupportedNames(reply, evidence) {
  const prose = String(reply).replace(/<a?:\w+:\d+>|<[@#]!?&?\d+>|<\/[\w -]+:\d+>/g, " ");
  const hay = evidence.toLowerCase();
  const openerOnly = sentenceOpeners(prose);
  const bad = new Set();
  for (const raw of prose.match(NAME_RE) ?? []) {
    if (openerOnly.has(raw)) continue;
    // "We've" and "Rally's" tokenise whole, so the possessive or contraction comes off before the
    // check. Without this the guard flagged "We've" as an invented name and the corrective round
    // produced a reply explaining what a contraction is.
    const word = raw.replace(/['’](s|ve|re|ll|d|t|m)$/i, "");
    if (word.length < 3 || NAME_STOPWORDS.has(word)) continue;
    if (hay.includes(word.toLowerCase())) continue;
    // Plurals of things the prompt only names in the singular: "Bishops" against "Bishop",
    // "Night Walkers" against "Night Walker". Without this the guard treated every class name in
    // the plural as invented and the corrective round answered with a lecture about class names.
    const singular = word.replace(/s$/i, "");
    if (singular.length >= 3 && hay.includes(singular.toLowerCase())) continue;
    // A real name used as a compound adjective tokenises whole, so the hyphen hides it: fight scenes
    // produced "Dominion-boosted" off a skill the tool had actually returned, and it cost a sentence.
    const lead = word.split(/[-–]/)[0];
    if (lead !== word && lead.length >= 3 && (NAME_STOPWORDS.has(lead) || hay.includes(lead.toLowerCase()))) continue;
    bad.add(word);
  }
  return [...bad];
}

// Arithmetic over two figures that ARE in the evidence is not a fabrication. The score gap is the
// case that kept firing: "304,130 against 220,224, a gap of 83,906" is three numbers, only two of
// which were ever looked up, and the third is just subtraction.
//
// Both operands have to appear in the REPLY as well as the evidence, so the model only gets this
// latitude when it shows its working. A bare number with nothing to derive it from is still caught,
// which matters, because the differences of a few hundred known numbers cover enough of the range
// that accepting any of them would blunt the guard badly.
// Rounded forms of the same figure count too. A gap of 3,999 written as "just under 4,000" is the
// same arithmetic said in plain English, and rejecting it filled the log with warnings about numbers
// that were right, which is what makes a real one impossible to spot.
const ROUNDING_STEPS = [10, 100, 1000, 10000];
const roundsTo = (derived, value) =>
  derived > 0 && (derived === value || ROUNDING_STEPS.some((step) => Math.round(derived / step) * step === value));

// At least ONE operand has to be a figure the reply itself cites; the other only has to have been
// looked up. Requiring both to be quoted was too strict, because "Rally is ahead by about 42,000"
// names one score and rounds the gap. Anchoring on a cited number still keeps this narrow: a figure
// with nothing in the reply to derive it from is untouched, which is the case the guard exists for.
//
// This is the only thing keeping the fabrication log readable now that a flagged number ships rather
// than being corrected: without it every fight scene quoting two scores and their gap warns, and a
// log that cries wolf on correct arithmetic is one nobody will read a real fabrication out of.
function derivedFromReply(value, shown, known) {
  for (const a of shown) {
    if (!known.has(a)) continue;
    const anchor = Number(a);
    for (const b of known) {
      const other = Number(b);
      if (!Number.isFinite(other)) continue;
      if (roundsTo(Math.abs(anchor - other), value) || roundsTo(anchor + other, value)) return true;
    }
  }
  return false;
}

function unsupportedNumbers(reply, evidence) {
  // Discord markup is not prose: an emote tag or a mention carries an 18 digit id, and when history
  // holds full-form emotes the model echoes one and the guard read the id as an invented figure,
  // spending a corrective round on markup.
  const prose = String(reply).replace(/<a?:\w+:\d+>|<[@#]!?&?\d+>|<\/[\w -]+:\d+>/g, " ");
  const known = numberTokens(evidence);
  const shown = numberTokens(prose);
  const bad = new Set();

  for (const raw of prose.match(/\d[\d,]*/g) ?? []) {
    const n = raw.replace(/,/g, "");
    if (n.length >= 4 && !known.has(n) && !derivedFromReply(Number(n), shown, known)) bad.add(n);
  }
  for (const [, raw] of prose.matchAll(PERCENT_RE)) {
    const n = raw.replace(/,/g, "");
    if (!known.has(n)) bad.add(n);
  }
  // Counted things are checked twice: the number has to exist, and for a named one it also has to be
  // attached to the thing being counted.
  for (const [, raw, noun] of prose.matchAll(COUNTED_RE)) {
    const n = raw.replace(/,/g, "");
    if (!known.has(n)) bad.add(n);
    else if (!GENERIC_COUNTED.test(noun) && !countedNearby(n, noun, evidence)) bad.add(n);
  }
  return [...bad];
}

// The one action the guards still take, shared by the name and internals checks: drop the sentences
// carrying a flagged token. Deterministic and free, where the old corrective round was a whole extra
// model request that was allowed to talk its way out of the fix and often did.
// A reply left too short to stand on its own is replaced rather than sent as a fragment.
// Cuts what names the invented thing, and cuts it in place.
//
// This used to split the WHOLE reply on sentence boundaries and rejoin it with spaces, which
// flattened every list it touched. "approx." and "1." both read as the end of a sentence, so an
// ingredient line got sliced in half, and the rejoin then threw away the newlines that made it a list
// at all: a pozole recipe came out as one run-on paragraph ending "2 cans (approx. Steps:", and a
// numbered list of drink options came out as the bare text "2. 3.". Lines are preserved now, and a
// line loses only the sentence that actually carried the token.
function cutSentencesNaming(text, tokens, label) {
  if (!text) return text;
  const lines = text.split("\n");
  const cleaned = lines.map((line) => {
    if (!tokens.some((t) => line.includes(t))) return line;
    return line
      .split(/(?<=[.!?])\s+/)
      .filter((s) => !tokens.some((t) => s.includes(t)))
      .join(" ")
      .trim();
  });
  // Lines that were already blank stay, so paragraph spacing survives; lines emptied by the cut go.
  const kept = cleaned
    .filter((line, i) => line.length > 0 || lines[i].trim().length === 0)
    .join("\n")
    .trim();
  log.warn("CHAT", `Saku ${label}: ${tokens.join(", ")} cut from the reply`);
  return kept.length >= 20 ? kept : "I don't have that one to hand, let me go and check.";
}

// Only for text that genuinely got cut off: back up to the last clean boundary. Lists trim to the
// last whole line, since "1. " in a numbered recipe otherwise looks like the end of a sentence and
// takes every step after it with it.
function trimToBoundary(text) {
  if (text.includes("\n")) {
    const cut = text.lastIndexOf("\n");
    return cut > text.length * 0.5 ? text.slice(0, cut).trimEnd() : text;
  }
  if (/[.!?)\]"'”’`]$/.test(text)) return text;
  const cut = Math.max(text.lastIndexOf(". "), text.lastIndexOf("! "), text.lastIndexOf("? "));
  return cut > text.length * 0.6 ? text.slice(0, cut + 1) : text;
}

module.exports = { numberTokens, HEDGED_RE, INTERNALS_RE, ROSTER_TOOLS, ROSTER_ASK, unsupportedNames, unsupportedNumbers, cutSentencesNaming, trimToBoundary };

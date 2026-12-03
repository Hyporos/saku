const { GAME_REFERENCE, CLASS_SKILLS } = require("./gameData.js");

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
// The tool declarations the model sees, and the gate that decides which ones ride along on a turn.

// ⎯⎯ Tool declarations ⎯⎯ //

const BASE_TOOLS = [
  {
    name: "getGameReference",
    description:
      "Your deeper MapleStory notes. Open the matching topic BEFORE answering in detail on boss drops, gear order, star force, symbols, HEXA, Legion, dailies, party and drop rules, guild skills, recurring events. For one boss's phases, a class's skills, or a map, use searchMapleStory instead.",
    input_schema: {
      type: "object",
      properties: {
        topic: { type: "string", enum: Object.keys(GAME_REFERENCE), description: "Which set of notes to open." },
      },
      required: ["topic"],
    },
  },
  {
    name: "getUsage",
    description:
      "Your own usage so far today, broken down per model: requests, prompt tokens, how many were cached, output tokens and cost each, plus the day's total and average per request. Use for 'how much have you used', 'what do you cost', 'which model costs the most', 'are you near a limit'. When someone asks what you cost, give the breakdown and not just the total. The result says whether a limit exists at all, so read it before implying one does.",
    input_schema: { type: "object", properties: {} },
  },
  {
    name: "getRankings",
    description:
      "Culvert leaderboard, highest first. weekly = one week's scores, yearly = last 52 summed. Reaches ANY rank and ANY past week: fromRank pages deeper (rank 57 = fromRank 57, limit 1), week or weeksAgo picks an older one. For the bottom of the board use findCharacters with order asc.",
    input_schema: {
      type: "object",
      properties: {
        metric: { type: "string", enum: ["weekly", "yearly"], description: "weekly or yearly" },
        week: { type: "string", description: "A specific week as a Wednesday date, YYYY-MM-DD. Omit for the last completed week." },
        weeksAgo: { type: "number", description: "How many weeks back instead of a date: 1 = last week (the last completed week), 4 = four weeks ago. Ignored if week is given." },
        fromRank: { type: "number", description: "Rank to start from, 1 = first place. Use this to reach any position, e.g. fromRank 57 with limit 1 for the 57th highest." },
        limit: { type: "number", description: "How many entries to return from fromRank onward (default 10, max 25)." },
      },
      required: ["metric"],
    },
  },
  {
    name: "getCharacter",
    description: "Public culvert stats for one character by name (loose/accent-insensitive match). Returns the character's stats, or a list of similar-name suggestions if there's no clear match. Use for characters that are NOT the current person's own.",
    input_schema: {
      type: "object",
      properties: { name: { type: "string", description: "The character name (as the user typed it)" } },
      required: ["name"],
    },
  },
  {
    name: "getMyProfile",
    description: "Culvert stats for the person currently talking to you, covering all of their own linked characters.",
    input_schema: { type: "object", properties: {} },
  },
  {
    name: "findCharacters",
    description:
      "Search the roster by class, branch, level, performance or player. For 'strongest Bishop', 'best mage', 'who improved most', 'highest level', 'newest members', 'how many pirates', 'the strongest alex'. Branch names (pirates, mages, archers, thieves, warriors) work in jobs. Class and level come from Nexon rankings, so a few are unresolved.",
    input_schema: {
      type: "object",
      properties: {
        person: {
          type: "string",
          description: "Loose match on the player's Discord name or the character name. Each result's player field is that Discord name: use it naturally, never say a character is 'owned by' anyone.",
        },
        jobs: {
          type: "array",
          items: { type: "string" },
          description: "Job names, or a branch that expands automatically ('Pirate', 'mages'). Omit for all jobs.",
        },
        sortBy: {
          type: "string",
          enum: ["weekly", "yearly", "personalBest", "improvement", "level", "memberSince", "openWeek", "nearPB", "streak"],
          description:
            "weekly = last completed week (default, = 'last week'). openWeek = week in progress ('who logged already'). yearly = last 52. improvement = change vs the week before. memberSince = join date. nearPB = percent of their own best. streak = consecutive weeks logged.",
        },
        order: {
          type: "string",
          enum: ["desc", "asc"],
          description:
            "desc (default) = biggest first: highest score, highest level, NEWEST member. asc = smallest first: LOWEST score, lowest level, OLDEST member. Pass asc for any 'lowest', 'worst', 'oldest' or 'been here longest' question.",
        },
        minLevel: { type: "number", description: "At or above this level." },
        maxLevel: { type: "number", description: "At or below this level." },
        minScore: { type: "number", description: "Score for the chosen metric at or above this." },
        limit: { type: "number", description: "How many to return (default 5, max 15)." },
      },
    },
  },
  {
    name: "getClassBenchmark",
    description:
      "Per-class scoreboard: count, average, median, high/low and the best character for each class last week, already ranked by average, next to the guild-wide figures. OMIT jobs to get EVERY class on the roster in one call, which is the right way to answer 'which class scores best', 'rank the classes' or 'top performing classes'. Never call this repeatedly for one class at a time. Pair with getMyProfile or getCharacter to place someone in the range.",
    input_schema: {
      type: "object",
      properties: {
        jobs: {
          type: "array",
          items: { type: "string" },
          description: "Optional. Job names to limit to, loosely matched. Leave this out entirely to get every class at once.",
        },
        minCharacters: {
          type: "number",
          description: "Optional. Only include classes with at least this many characters on the roster, for questions like 'classes with at least 5 members'.",
        },
      },
    },
  },
  {
    name: "getGuildComposition",
    description:
      "Class spread and level spread: counts per job, pre-summed counts per class branch, and how many sit at each level with the median and highest. Use for 'how many bishops', 'how many pirates', 'what classes are in the guild', and anything about levels. Required before any claim about how much of the roster is at a level.",
    input_schema: { type: "object", properties: {} },
  },
  {
    name: "searchMapleStory",
    description:
      "Look it up on the MapleStory Wiki (maplestorywiki.net) for any MapleStory thing you are not fully sure of: newer bosses, regions, gear tiers past Genesis and Eternal, boss mechanics, class skills and reworks, drop sources, systems, or terminology. Use this instead of guessing, hedging, or saying you don't know. Returns page excerpts and section text, not a written answer, and the wiki can lag the newest patch.",
    input_schema: {
      type: "object",
      properties: { query: { type: "string", description: "What to look up, phrased as a specific question." } },
      required: ["query"],
    },
  },
];

const BEE_TOOLS = [
  {
    name: "getGuildStats",
    description: "[Bee only] Guild-wide culvert stats for a week: total score, submitted count, average, median, and percentiles.",
    input_schema: {
      type: "object",
      properties: { week: { type: "string", description: "Wednesday date YYYY-MM-DD. Omit for the last completed week." } },
    },
  },
  {
    name: "getWallOfShame",
    description: "[Bee only] Members whose culvert participation rate is at or below a threshold (the 'wall of shame'). Use for admin questions about who is inactive or missing scores.",
    input_schema: {
      type: "object",
      properties: { maxParticipation: { type: "number", description: "Max participation percent to include (default 60)." } },
    },
  },
];

// Tools that are irrelevant to almost every message only ship when the message plausibly wants them.
// searchMapleStory is deliberately NOT gated: it's the fallback the whole prompt leans on instead of
// guessing, and any pattern loose enough to be safe would match nearly everything anyway, so gating
// it would buy nothing and risk a lot. The roster tools are ~1,400 tokens of schema. Tools render
// ahead of the system prompt and cache with it, but each distinct tool set is its own cache entry,
// so the gate trades a few extra cache writes for keeping chit-chat and pure game questions lean.
//
// This gate is deliberately generous, because the two failure modes are not equal. Shipping the tools
// when they weren't needed costs a fraction of a cent. Withholding them when they were means Saku
// cannot look someone's score up at all and has to say so, which is the bug that regex-gating the
// channel roll already caused once. Anything that even glances at people, scores or the guild counts.
const CULVERT_WORDS =
  /\b(score|scores|scored|scoring|rank|ranks|ranked|ranking|rankings|leaderboard|board|culvert|gpq|week|weeks|weekly|point|points|pb|best|worst|top|bottom|strongest|weakest|strong|weak|highest|lowest|average|median|total|totals|class|classes|job|jobs|level|levels|guild|roster|member|members|player|players|character|characters|main|mule|mules|who|whos|whose|improve|improved|improvement|streak|compare|compared|comparison|vs|versus|fight|fights|beat|beats|win|wins|stats|stat|profile|standing|standings|participation|logged|log|submit|submitted|ahead|behind|gap|sandbag|sandbagging|heater|carrying|doing|doin|us|our|we)\b/i;

// A capitalised word that isn't opening the sentence is usually a character or member name, and an
// @mention always is. Either way the question is about a person, so the roster tools ride along.
const NAMES_SOMEONE = /\S\s+[A-Z][A-Za-z0-9'’]{2,}|<@!?\d+>/;

// Real character names, lowercased, kept current by refreshRosterMeta. Capitalisation is the one
// thing you cannot rely on in chat: "hows etel doing" and "whats rally at" are ordinary questions
// about people that carry no keyword and no capital letter, and they were being withheld.
const ROSTER_NAMES = new Set();

// Class names are people questions too ("list the bishops"). Unlike the roster they never change,
// so they seed themselves on first use instead of riding on a database refresh that might fail.
let CLASS_WORDS = null;
const classWords = () =>
  (CLASS_WORDS ??= {
    single: new Set(Object.keys(CLASS_SKILLS).filter((k) => !/[ ()]/.test(k)).map((k) => k.toLowerCase())),
    phrases: Object.keys(CLASS_SKILLS).filter((k) => /[ ()]/.test(k)).map((k) => k.toLowerCase().replace(/ *\(.*/, "")),
  });

const namesSomeoneReal = (message) => {
  const text = String(message).toLowerCase();
  const { single, phrases } = classWords();
  if (phrases.some((p) => text.includes(p))) return true;
  for (const word of text.match(/[a-z0-9'’]{3,}/g) ?? []) {
    if (ROSTER_NAMES.has(word)) return true;
    if (single.has(word) || single.has(word.slice(0, -1)) || single.has(word.slice(0, -2))) return true;
  }
  return false;
};

const ROSTER_GATE = {
  test: (message) => CULVERT_WORDS.test(message) || NAMES_SOMEONE.test(message) || namesSomeoneReal(message),
};

const SITUATIONAL = {
  getUsage: /\b(usage|request|requests|token|tokens|cost|costs|limit|quota|budget|expensive|bill)/i,
  getRankings: ROSTER_GATE,
  findCharacters: ROSTER_GATE,
  getClassBenchmark: ROSTER_GATE,
  getCharacter: ROSTER_GATE,
  getMyProfile: ROSTER_GATE,
  getGuildComposition: ROSTER_GATE,
};

// Saku's backup memory: older notes about the person talking, and further back in its own channel.
const RECALL_NOTES = {
  name: "recallNotes",
  description:
    "Search what this person has told you in earlier chats, older things included. Use it when they refer to something from before that isn't in front of you ('remember when...', 'how did that go'), before saying you don't know.",
  input_schema: {
    type: "object",
    properties: { query: { type: "string", description: "A few words about what to look for, e.g. 'lotus clear' or 'new job'." } },
    required: ["query"],
  },
};
const SEARCH_CHANNEL = {
  name: "searchChannel",
  description:
    "Search further back in this channel than the recent messages you can see (up to about 500 messages). Use it when someone refers to something said here earlier that isn't in the log. Returns matching lines with who said them and when.",
  input_schema: {
    type: "object",
    properties: { query: { type: "string", description: "A word or name to look for." } },
    required: ["query"],
  },
};

const buildTools = (bee, priv, message = "", { inSakuChannel = false } = {}) => {
  const relevant = (t) => !SITUATIONAL[t.name] || SITUATIONAL[t.name].test(message);
  const base = [...BASE_TOOLS.filter(relevant), RECALL_NOTES, ...(inSakuChannel ? [SEARCH_CHANNEL] : [])];
  return bee && priv ? [...base, ...BEE_TOOLS] : base;
};

// A turn that used one of these is stored as private, whatever else it was.
const BEE_TOOL_NAMES = new Set(BEE_TOOLS.map((t) => t.name));

module.exports = { ROSTER_NAMES, BEE_TOOL_NAMES, buildTools };

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
// One line format for everything the bot says about itself.
//
//   02:15:31  INFO  [CMD]      wrignt /gpq score:304130 -> ok (842ms)
//   02:15:44  WARN  [CHAT]     claude-opus-5-5 unavailable, benched for a minute
//   02:16:02  ERROR [STAR]     sync failed for 1525682715553431665 - Unknown Message
//
// Before this there were ninety-eight console calls using eight different ad-hoc prefixes, and 70% of
// them were error handling: you could see what broke but never what happened. The level and the tag
// together replace every one of those prefixes, so `Error - ` inside a console.error is gone too, and
// output can finally be filtered by subsystem.
//
// LOG_LEVEL=debug turns on the noisy per-request detail (tool calls, OCR internals) without a code
// change. Default is info.

const LEVELS = { debug: 10, info: 20, warn: 30, error: 40, silent: 99 };
const threshold = LEVELS[String(process.env.LOG_LEVEL ?? "").toLowerCase()] ?? LEVELS.info;

// Every subsystem that may appear in a log line. Adding one here is the whole registration step, and
// tests/logTags.js fails if a tag is used anywhere in src/ without being listed.
const TAGS = [
  "SERVER", // boot, shutdown, the express api, uncaught failures
  "CMD", // slash command usage and dispatch
  "CHAT", // Saku's AI: models, guards, memory, tools
  "SCAN", // OCR of culvert screenshots
  "STAR", // the starboard
  "CULVERT", // scores, weeks, the roster
  "LEVEL", // message XP and ranks
  "MEMBER", // joins, leaves, nickname changes
  "EVENT", // guild events and mob counts
  "CRON", // scheduled jobs: birthdays, anniversaries, reminders
  "LATENCY", // the channel latency monitor
  "API", // http routes the webapp calls
];

// Padded so the level and tag columns line up, which is what makes a wall of these skimmable.
const WIDTH = Math.max(...TAGS.map((t) => t.length)) + 2;
const stamp = () => new Date().toISOString().slice(11, 19);

function emit(level, tag, message, err) {
  if (LEVELS[level] < threshold) return;
  let line = `${stamp()}  ${level.toUpperCase().padEnd(5)} ${`[${tag}]`.padEnd(WIDTH)} ${message}`;

  // Callers pass either a real Error or an already-unwrapped message, because both shapes existed
  // across the codebase. Both are accepted rather than made uniform at ninety-eight call sites.
  if (err !== undefined && err !== null) {
    const detail = err instanceof Error ? err.message : String(err);
    if (detail) line += ` - ${detail.replace(/\s+/g, " ").slice(0, 300)}`;
  }

  (level === "error" ? console.error : level === "warn" ? console.warn : console.log)(line);

  // The stack is the whole reason to keep an error log, so it follows the line rather than replacing
  // it. Indented so it reads as belonging to the line above.
  if (level === "error" && err instanceof Error && err.stack) {
    console.error(
      err.stack
        .split("\n")
        .slice(1, 6)
        .map((l) => `           ${l.trim()}`)
        .join("\n")
    );
  }
}

const log = {
  debug: (tag, message, err) => emit("debug", tag, message, err),
  info: (tag, message, err) => emit("info", tag, message, err),
  warn: (tag, message, err) => emit("warn", tag, message, err),
  error: (tag, message, err) => emit("error", tag, message, err),
  TAGS,
};

module.exports = { log, TAGS };

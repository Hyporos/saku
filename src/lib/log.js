// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
// One line format for everything the bot says about itself, so output can be filtered by area:
//
//   02:15:31  INFO  [CMD]      wrignt /culvert gpq score:304130 -> ok (842ms)
//   02:15:44  WARN  [CHAT]     Saku chat: claude-opus-5-5 unavailable, benched for a minute
//   02:16:02  ERROR [STAR]     Starboard sync failed for 1525682715553431665 - Unknown Message
//
// LOG_LEVEL (debug, info, warn, error or silent) sets the lowest level printed; the default is info.

const { inspect } = require("node:util");

const LEVELS = { debug: 10, info: 20, warn: 30, error: 40, silent: 99 };

// Every area that may appear in a log line. tests/logTags.js fails on a tag used in src/ that is not
// listed here, because a typo would otherwise split an area's lines in two without anyone noticing.
const TAGS = [
  "SERVER", // boot, shutdown, the webapp server, uncaught failures
  "CMD", // slash command usage, denials and dispatch
  "CHAT", // Saku's AI: models, guards, memory, tools
  "SCAN", // reading culvert screenshots
  "STAR", // the starboard
  "CULVERT", // scores, weeks, the roster
  "LEVEL", // message XP and ranks
  "MEMBER", // joins, leaves, nickname changes
  "EVENT", // guild events and mob counts
  "CRON", // scheduled jobs: birthdays, anniversaries, reminders, the checklist
  "LATENCY", // the channel latency monitor
  "API", // http routes the webapp calls
];

const WIDTH = Math.max(...TAGS.map((t) => t.length)) + 2;
const stamp = () => new Date().toISOString().slice(11, 19);

// Read on every call rather than at load, so it holds even when this file loads before dotenv runs.
const threshold = () => LEVELS[String(process.env.LOG_LEVEL ?? "").toLowerCase()] ?? LEVELS.info;

function emit(level, tag, message, err) {
  if (LEVELS[level] < threshold()) return;
  let line = `${stamp()}  ${level.toUpperCase().padEnd(5)} ${`[${tag}]`.padEnd(WIDTH)} ${message}`;

  // Callers pass either a real Error or an already-unwrapped message; both are accepted.
  if (err !== undefined && err !== null) {
    const detail = err instanceof Error ? err.message || err.name : typeof err === "object" ? inspect(err, { depth: 2, breakLength: Infinity }) : String(err);
    if (detail) line += ` - ${detail.replace(/\s+/g, " ").slice(0, 300)}`;
  }

  // console is looked up on each call so tests that silence it still can.
  (level === "error" ? console.error : level === "warn" ? console.warn : console.log)(line);

  // The stack follows an error line, indented so it reads as part of it, then any causes it wraps.
  if (level === "error" && err instanceof Error) console.error(trace(err, 0));
}

const frames = (err) => (err.stack ?? "").split(/\r?\n/).filter((l) => /^\s+at /.test(l)).slice(0, 5);

function trace(err, depth) {
  const lines = frames(err).map((l) => `           ${l.trim()}`);
  const inner = [...(err.cause !== undefined ? [err.cause] : []), ...(Array.isArray(err.errors) ? err.errors : [])];
  for (const cause of depth < 3 ? inner : []) {
    const head = cause instanceof Error ? `${cause.name}: ${cause.message}` : inspect(cause, { depth: 2, breakLength: Infinity });
    lines.push(`           caused by: ${head.replace(/\s+/g, " ").slice(0, 300)}`);
    if (cause instanceof Error) lines.push(trace(cause, depth + 1));
  }
  return lines.filter(Boolean).join("\n");
}

const log = {
  debug: (tag, message, err) => emit("debug", tag, message, err),
  info: (tag, message, err) => emit("info", tag, message, err),
  warn: (tag, message, err) => emit("warn", tag, message, err),
  error: (tag, message, err) => emit("error", tag, message, err),
};

module.exports = { log, TAGS };

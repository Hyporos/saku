const {
  Client,
  Collection,
  GatewayIntentBits,
  Partials,
} = require("discord.js");
const fs = require("node:fs");
const path = require("node:path");
require("dotenv").config();
const express = require("express");
const mongoose = require("mongoose");
const routes = require("./api/index.js");
const { SCHEDULE_TZ, JOB_DEFINITIONS, computeNextRun, startAllJobs } = require("./scheduling/registry.js");
const { setBirthdays, setAnniversaries } = require("./scheduling/jobs.js");
const { stopLatencyMonitor } = require("./scheduling/latencyMonitor.js");
const { loadCommands } = require("./lib/loadCommands.js");
const { hostingPlan, startWebapp } = require("./hosting.js");
const { log } = require("./lib/log.js");

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

// Which code is running, first thing in the host console, so a restart that didn't pick up an update
// shows at a glance. The commit when the host deploys from git; otherwise the newest file under src/,
// which is when files were last uploaded.
function codeVersion() {
  try {
    const out = require("node:child_process").execSync('git log -1 --format="%h %cs %s"', { cwd: __dirname, stdio: ["ignore", "pipe", "ignore"] });
    return `commit ${String(out).trim()}`;
  } catch {
    let newest = 0;
    const walk = (dir) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else newest = Math.max(newest, fs.statSync(full).mtimeMs);
      }
    };
    walk(__dirname);
    return `no git here; newest file in src/ is from ${new Date(newest).toISOString().replace("T", " ").slice(0, 16)} UTC`;
  }
}
// Last line of defence, not error handling: log whatever escaped and keep the bot, its jobs and the
// API up. Node 22 exits on an unhandled rejection by default.
process.on("unhandledRejection", (error) => log.error("SERVER", "Unhandled rejection", error));
process.on("uncaughtException", (error) => log.error("SERVER", "Uncaught exception", error));

log.info("SERVER", `Saku code version: ${codeVersion()} | chat model first: ${process.env.SAKU_CHAT_MODEL || "claude-opus-5-5 (default)"}`);

const app = express();
app.set("case sensitive routing", true);

// No CORS: nothing in a browser calls this API. The webapp reaches it server-side through its own
// /bot/* proxy, and server-to-server requests ignore CORS entirely. Allowing every origin only made
// the routes reachable from any page on the internet.

// Open, for an uptime pinger. Status and uptime only: nothing about the guild or its data.
app.get("/health", (_req, res) => {
  res.json({ status: client.isReady() ? "ok" : "starting", uptime: Math.round(process.uptime()) });
});

// Bodies are parsed inside the router, after its secret check.
app.use("/api", routes);

// With SERVE_WEBAPP on, the webapp is served from this process too and the API answers on localhost
// only (hosting.js, docs/deploy.md).
let plan;
try {
  plan = hostingPlan();
} catch (error) {
  log.error("SERVER", error.message);
  process.exit(1);
}
const server = app.listen(plan.apiPort, plan.apiHost, () => {
  log.info("SERVER", `Server Started at ${plan.apiHost}:${plan.apiPort}`);
});
// A bot with no API looks alive on Discord while the panel is dead, so a failed listen ends the
// process and lets the host restart it.
server.on("error", (error) => {
  log.error("SERVER", `The API could not listen on port ${plan.apiPort}`, error);
  process.exit(1);
});
let webServer = null;

// Create a new client instance
const client = new Client({
  // Each of these used to be wrapped in its own array and bitwise-OR'd together. That happened to
  // produce the right number — a one-element array coerces to its element — but only because every
  // intent is a single value. discord.js takes the plain list.
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.GuildMessageReactions,
  ],
  // Message and Reaction partials are what let a reaction on an older message fire at all: without
  // them Discord drops the event whenever the message has left the cache, which the sweeper below
  // makes routine. The handler fetches whatever arrives partial before reading it.
  partials: [Partials.GuildMember, Partials.Message, Partials.Reaction, Partials.Channel],
  // Saku's chat reads the channel tail on every mention, so messages pile up in the cache. Sweep
  // them hourly and keep only the last half hour, which is all the context ever looks at.
  sweepers: {
    messages: { interval: 3600, lifetime: 1800 },
    threads: { interval: 3600, lifetime: 3600 },
  },
});

// Make the Discord client accessible inside Express route handlers via req.app.get("client")
app.set("client", client);

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
// Cron registry (see scheduling/registry.js)

// Keeps references to running CronJob instances so shutdown can stop them.
const activeJobs = {};

// Expose the cron registry so route handlers can read it via req.app.get("cronRegistry").
app.set("cronRegistry", {
  timeZone: SCHEDULE_TZ,
  getDefinitions: () => JOB_DEFINITIONS,
  computeNextRun,
});

// Grab all of the slash command files
client.commands = new Collection(loadCommands().map((command) => [command.data.name, command]));

// Grab all of the event handler files
const eventsPath = path.join(__dirname, "events");
const eventFiles = fs
  .readdirSync(eventsPath)
  .filter((file) => file.endsWith(".js"));

for (const file of eventFiles) {
  const filePath = path.join(eventsPath, file);
  const event = require(filePath);

  // A handler's promise used to be dropped, so one rejection anywhere ended the whole process.
  const run = (...args) =>
    Promise.resolve()
      .then(() => event.execute(...args))
      .catch((error) => log.error("SERVER", `The ${event.name} handler failed`, error));
  if (event.once) client.once(event.name, run);
  else client.on(event.name, run);
}

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
// Startup and shutdown

// Jobs started here rather than in ready.js, so shutdown can stop every one of them.
const otherJobs = [];

// The database first: commands, jobs and the ready handler all read it, and a connect that was never
// awaited left them waiting in mongoose's buffer, or failed as an unhandled rejection.
async function start() {
  // First, so a missing build or SESSION_SECRET stops the start at once, in plain words.
  if (plan.webPort !== null) {
    try {
      webServer = await startWebapp(plan);
    } catch (error) {
      log.error("SERVER", `The webapp could not start: ${error.message}`);
      process.exit(1);
    }
    webServer.on("error", (error) => log.error("SERVER", "The webapp server failed", error));
    log.info("SERVER", `Webapp served on port ${plan.webPort}`);
  }

  try {
    await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 15_000 });
  } catch (error) {
    log.error("SERVER", `Could not connect to MongoDB, check MONGO_URI: ${error.message}`);
    process.exit(1);
  }
  log.info("SERVER", "Connected to MongoDB");

  startAllJobs(client, activeJobs);
  otherJobs.push(setBirthdays(client), setAnniversaries(client));

  // Log in to Discord with the bot's token
  await client.login(process.env.DISCORD_TOKEN);
}

// Stops taking new work, then closes the connections, so a restart from the panel does not cut a
// write off halfway. Forced after ten seconds in case a close hangs.
let stopping = false;
async function shutdown(signal) {
  if (stopping) return;
  stopping = true;
  log.info("SERVER", `${signal} received, shutting down`);
  setTimeout(() => process.exit(0), 10_000).unref();

  for (const job of [...Object.values(activeJobs), ...otherJobs]) job.stop();
  stopLatencyMonitor();
  server.close();
  webServer?.close();
  await client.destroy().catch((error) => log.error("SERVER", "Could not close the Discord client", error));
  await mongoose.disconnect().catch((error) => log.error("SERVER", "Could not close MongoDB", error));
  process.exit(0);
}
process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));

start().catch((error) => {
  log.error("SERVER", "Saku could not start", error);
  process.exit(1);
});

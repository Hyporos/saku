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
const routes = require("./api/index.js");
const { loadDstOffset, saveDstState, JOB_DEFINITIONS, computeNextRun, startAllJobs } = require("./scheduling/registry.js");
const { log } = require("./lib/log.js");

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

const app = express();

app.use(express.json({ limit: "50mb" }));

// No CORS: nothing in a browser calls this API. The webapp reaches it server-side through its own
// /bot/* proxy, and server-to-server requests ignore CORS entirely. Allowing every origin only made
// the routes reachable from any page on the internet.

// Bound silently: ready.js reports the port alongside the login, so this doesn't need its own line.
// A bind that fails still throws EADDRINUSE loudly on its own.
app.listen(routes.API_PORT, "0.0.0.0");

app.use("/api", routes);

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
// DST state & cron registry (see scheduling/registry.js)

let dstOffset = loadDstOffset();

// Keeps references to running CronJob instances so they can be stopped on DST toggle.
const activeJobs = {};

// Expose the cron registry so route handlers can read state and trigger DST toggles
// via req.app.get("cronRegistry").
app.set("cronRegistry", {
  getDstOffset: () => dstOffset,
  setDstOffset: (newOffset) => {
    dstOffset = newOffset;
    saveDstState(newOffset);
    startAllJobs(client, activeJobs, newOffset);
  },
  getDefinitions: () => JOB_DEFINITIONS,
  computeNextRun: (def) => computeNextRun(def, dstOffset),
});

startAllJobs(client, activeJobs, dstOffset);

// Grab all of the slash command files
client.commands = new Collection();

const foldersPath = path.join(__dirname, "commands");
const commandFolders = fs.readdirSync(foldersPath);

for (const folder of commandFolders) {
  const commandsPath = path.join(foldersPath, folder);
  const commandFiles = fs
    .readdirSync(commandsPath)
    .filter((file) => file.endsWith(".js"));

  for (const file of commandFiles) {
    const filePath = path.join(commandsPath, file);
    const command = require(filePath);

    if ("data" in command && "execute" in command) {
      client.commands.set(command.data.name, command);
    } else {
      log.warn("SERVER", `${filePath} is missing a "data" or "execute" export, skipped`);
    }
  }
}

// Grab all of the event handler files
const eventsPath = path.join(__dirname, "events");
const eventFiles = fs
  .readdirSync(eventsPath)
  .filter((file) => file.endsWith(".js"));

for (const file of eventFiles) {
  const filePath = path.join(eventsPath, file);
  const event = require(filePath);

  if (event.once) {
    client.once(event.name, (...args) => event.execute(...args));
  } else {
    client.on(event.name, (...args) => event.execute(...args));
  }
}

// Nothing was catching these before, so an unhandled rejection took the process down leaving only
// the host's crash file: no tag, no message, no idea which subsystem was mid-flight. Logged rather
// than swallowed, and the process is still allowed to exit on a genuine uncaught exception, because
// carrying on from an unknown state is how you get a bot that is up but quietly broken.
process.on("unhandledRejection", (reason) => {
  log.error("SERVER", "unhandled promise rejection", reason instanceof Error ? reason : new Error(String(reason)));
});

process.on("uncaughtException", (err) => {
  log.error("SERVER", "uncaught exception, shutting down", err);
  process.exit(1);
});

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => {
    log.info("SERVER", `${signal} received, shutting down`);
    client.destroy();
    process.exit(0);
  });
}

// Log in to Discord with the bot's token
client.login(process.env.DISCORD_TOKEN);

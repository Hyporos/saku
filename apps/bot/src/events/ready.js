const { Events } = require("discord.js");
const mongoose = require("mongoose");
const os = require("os");
const { checkForCrashes } = require("../scheduling/health.js");
const { setBirthdays, setAnniversaries } = require("../scheduling/jobs.js");
const { startLatencyMonitor } = require("../scheduling/latencyMonitor.js");
const { refreshRosterMeta, refreshServerExtras, setChatCommandId } = require("../features/chat/index.js");
const { reconcileStarboard } = require("../domain/starboard.js");
const { CHANNELS, GUILD_ID } = require("../config/ids.js");
const { API_PORT } = require("../api/index.js");
const { log } = require("../lib/log.js");

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

module.exports = {
  name: Events.ClientReady,
  once: true,
  async execute(client) {
    // Set the activity of the bot
    client.user.setActivity("MapleStory | /help");

    // Connect to the database
    mongoose.connect(process.env.MONGO_URI);

    // Members are the one thing the gateway does not hand over: GUILD_CREATE carries channels, roles
    // and the full emoji list, but members arrive one at a time as they speak, so the roster's person
    // search and pronoun lookups need this explicit fetch. Emotes used to be fetched here too — they
    // were already in the cache from the gateway, so that call fetched 316 emotes the bot had.
    const guild = await client.guilds.fetch(GUILD_ID);
    const [members, commands, scheduledEvents] = await Promise.all([
      guild.members.fetch(),
      // Commands are registered globally, so their ids live on the application. Only needed so a
      // slash command can be written as a clickable </chat:id> link instead of plain text.
      client.application.commands.fetch().catch(() => null),
      // Awaited so its count lands in the one cache line below rather than trailing after it.
      refreshServerExtras(guild),
    ]);
    setChatCommandId(commands?.find((c) => c.name === "chat")?.id);

    const emojis = guild.emojis.cache;
    log.info("SERVER", `Saku is online — API running on ${API_PORT}!`);
    log.info("SERVER", `Warmed ${members.size} members, ${emojis.size} emotes ` +
        `${guild.channels.cache.size} channels, ` +
        `${guild.roles.cache.size} roles, ${scheduledEvents} events`);

    // Report a recent crash to the server, if any
    if (os.hostname() !== "DESKTOP-15LSGET") {
      const channel = client.channels.cache.get(CHANNELS.CRASH_LOG);
      checkForCrashes(channel);
    }

    await setBirthdays(client);
    setAnniversaries(client);

    // The channel pings only get through from a host that can reach the MapleStory servers on 8585,
    // which the dev machine cannot — every round failed there and the embed said so to the whole
    // channel. Off by env rather than by deletion, because whether it works is a property of where
    // the bot is running, not of the code: set LATENCY_MONITOR=off where it can't connect.
    if (process.env.LATENCY_MONITOR !== "off") {
      await startLatencyMonitor(client);
    }

    // Top up Saku's cached class/level data for the roster (slow, in the background)
    refreshRosterMeta();
    setInterval(refreshRosterMeta, 24 * 60 * 60 * 1000);

    // Catch up the starboard on everything that happened while the process was down. Reaction events
    // only arrive while connected, so a message that crossed the threshold during a restart was
    // never posted and one that gained stars kept a stale number. Not awaited: it walks channel
    // history at a deliberately slow pace and nothing else needs to wait for it.
    reconcileStarboard(client);
  },
};

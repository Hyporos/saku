const { Events } = require("discord.js");
const os = require("os");
const { checkForCrashes } = require("../scheduling/health.js");
const { startLatencyMonitor } = require("../scheduling/latencyMonitor.js");
const { refreshRosterMeta, refreshServerExtras, setChatCommandId } = require("../features/chat/index.js");
const { reconcileStarboard } = require("../domain/starboard.js");
const { CHANNELS, GUILD_ID } = require("../config/ids.js");
const { log } = require("../lib/log.js");

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

module.exports = {
  name: Events.ClientReady,
  once: true,
  async execute(client) {
    // Set the activity of the bot
    client.user.setActivity("MapleStory | /help");

    // Warm the caches everything else reads from, so nothing depends on a lazy fetch later. Members
    // back the roster's person search and pronoun lookups; emotes back Saku's own emote list and the
    // repair pass that rebuilds a misspelled :name: into a real one, which silently deletes emotes if
    // the cache is empty. Channels and roles arrive with the gateway payload, so they only get counted.
    const guild = await client.guilds.fetch(GUILD_ID);
    const [members, emojis, commands, scheduledEvents] = await Promise.all([
      guild.members.fetch(),
      guild.emojis.fetch(),
      // Registered on every start, so the host never needs a deploy-commands run. The </chat:id> link needs the ids.
      client.application.commands
        .set(client.commands.map((command) => command.data.toJSON()))
        .catch((error) => {
          log.error("SERVER", "Could not register slash commands", error);
          return client.application.commands.fetch().catch(() => null);
        }),
      // Primes the guild's pinned notes and scheduled events for Saku's chat context. Awaited here so its
      // count lands in the one cache line below. No interval: the chat path refreshes it on its own TTL.
      refreshServerExtras(guild).catch(() => null),
    ]);
    setChatCommandId(commands?.find((c) => c.name === "chat")?.id);

    // Display event responses
    log.info("SERVER", `Ready! Logged in as ${client.user.tag}`);
    log.info(
      "SERVER",
      `Cache warmed: ${members.size} members, ${emojis.size} emotes ` +
        `(${emojis.filter((e) => /^saku/i.test(e.name)).size} saku*), ${guild.channels.cache.size} channels, ${guild.roles.cache.size} roles, ` +
        `${scheduledEvents ?? 0} scheduled events`
    );

    // Report a recent crash to the server, if any
    if (os.hostname() !== "DESKTOP-15LSGET") {
      const channel = client.channels.cache.get(CHANNELS.CRASH_LOG);
      checkForCrashes(channel);
    }

    // LATENCY_MONITOR=off keeps a second machine (the PC) out of the channel; its failure must not skip the catch-ups below.
    if (process.env.LATENCY_MONITOR !== "off") {
      await startLatencyMonitor(client).catch((error) => log.error("LATENCY", "Could not start the latency monitor", error));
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

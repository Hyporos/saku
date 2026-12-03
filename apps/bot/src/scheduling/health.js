const { CronJob } = require("cron");
const fs = require("fs");
const path = require("path");
const dayjs = require("dayjs");
const utc = require("dayjs/plugin/utc");
dayjs.extend(utc);
const { log } = require("../lib/log.js");

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

/**
 * Check if the bot has crashed in the last 2 minutes. If so, send a crash report.
 *
 * @param {string} channel - The channel for the message to be sent to.
 */

function checkForCrashes(channel) {
  fs.readdir("/home/container/.apollo/crashes", (err, files) => {
    if (err) {
      log.error("SERVER", "Cannot find the crash log directory");
      return;
    }

    // Check each file in the directory
    for (const file of files) {
      const fileNamePattern =
        /^crash-(\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2})\.log$/;
      const match = fileNamePattern.exec(file);

      if (match) {
        // Parse the date from the file name
        const fileDate = dayjs.utc(match[1]);
        const now = dayjs().utc();

        // Check if the file was created today and on this hour
        if (fileDate.isSame(now, "day") && fileDate.isSame(now, "hour")) {
          // Check if the file date is within the last 2 minutes
          if (now.diff(fileDate, "minute") <= 2) {
            // If channel found, send the crash report
            if (channel) {
              const filePath = path.join(
                "/home/container/.apollo/crashes/",
                file
              );
              channel
                .send({
                  content: `Uh oh! Saku ran into an issue and temporarily crashed but is back online now:`,
                  files: [filePath],
                })
                .catch((error) => log.error("SERVER", "Could not post the crash report", error?.message ?? error));
            }

            break;
          }
        }
      }
    }
  });
}


/**
 * Wraps a cron tick so a failure is logged instead of escaping. cron only catches a tick that throws
 * synchronously; a rejected promise from an async tick went unhandled and ended the process.
 *
 * @param {string} label - What the job is, for the log line.
 * @param {Function} fn - The tick, sync or async.
 * @returns {Function} An async tick that never rejects.
 */
const safeTick = (label, fn) => async () => {
  try {
    await fn();
  } catch (error) {
    log.error("CRON", `Scheduled job "${label}" failed`, error?.message ?? error);
  }
};

/**
 * Creates a scheduled job that sends a message to a specified channel.
 *
 * @param {Object} client - The client object from Discord.js.
 * @param {string} channel - The channel id for the message to be sent to.
 * @param {string} schedule - The cron schedule to be used for the job.
 * @param {string|Function} message - The message to be sent to the channel, or a function that returns the message.
 * @param {string} timeZone - The IANA zone the schedule is read in, so the host's own zone never matters.
 */

const createScheduledJob = (client, channelId, schedule, message, timeZone) => {
  return new CronJob(
    schedule,
    safeTick(`message to ${channelId}`, async () => {
      const channel = client.channels.cache.get(channelId);

      if (!channel) {
        log.error("CRON", `Channel ${channelId} not found`);
        return;
      }

      const messageContent = typeof message === "function" ? message() : message;
      await channel.send(messageContent);
    }),
    null,
    false,
    timeZone
  );
};

module.exports = { checkForCrashes, createScheduledJob, safeTick };

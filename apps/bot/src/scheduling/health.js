const { CronJob } = require("cron");
const fs = require("fs");
const path = require("path");
const dayjs = require("dayjs");
const utc = require("dayjs/plugin/utc");
const { log } = require("../lib/log.js");
dayjs.extend(utc);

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
              channel.send({
                content: `Uh oh! Saku ran into an issue and temporarily crashed but is back online now:`,
                files: [filePath],
              });
            }

            break;
          }
        }
      }
    }
  });
}


/**
 * Creates a scheduled job that sends a message to a specified channel.
 *
 * @param {Object} client - The client object from Discord.js.
 * @param {string} channel - The channel id for the message to be sent to.
 * @param {string} schedule - The cron schedule to be used for the job.
 * @param {string|Function} message - The message to be sent to the channel, or a function that returns the message.
 */

const createScheduledJob = (client, channelId, schedule, message) => {
  return new CronJob(schedule, () => {
    const channel = client.channels.cache.get(channelId);

    if (!channel) {
      log.warn("SERVER", `crash report channel ${channelId} not found`);
    }

    const messageContent = typeof message === 'function' ? message() : message;
    channel.send(messageContent);
  });
};

module.exports = { checkForCrashes, createScheduledJob };

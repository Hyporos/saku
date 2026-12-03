const { EmbedBuilder } = require("discord.js");
const { CronJob, CronTime } = require("cron");
const { createScheduledJob, safeTick } = require("./health.js");
const { sendWeeklyChecklist } = require("./checklist.js");
const { CHANNELS, ROLES } = require("../config/ids.js");
const { ACCENT, SAKU_ICON } = require("../config/brand.js");

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
// Time zone
//
// Jobs run on Toronto wall-clock time, whatever zone the host is in (decision 21). cron works out
// daylight saving itself, so a job set for 8:00 fires at 8:00 in Toronto all year. This replaced a
// daylight saving offset the owner flipped by hand from the panel, kept in a file a deploy reset.
// Monster Park and the weekly checklist follow the game's reset instead, 00:00 UTC all year
// (decision 38): a definition with its own timeZone runs in that zone.

const SCHEDULE_TZ = "America/Toronto";
const RESET_TZ = "UTC";

const timeZoneOf = (def) => def.timeZone ?? SCHEDULE_TZ;

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
// Job definitions

const remindersScanChannel = CHANNELS.REMINDERS_SCAN;
const sakuChannel = CHANNELS.SAKU;
const announcementsChannel = CHANNELS.ANNOUNCEMENTS;

// Structured job registry. baseHour (and baseMinute) is the wall-clock time the job fires at in its
// zone (timeZone, Toronto when unset); days is an array of day-of-week integers (0 = Sun … 6 = Sat) in
// that zone, empty = every day.
// The culvert reminders ran to a full definition per firing time, blocks that differed only in an hour
// and a day. Built from a table instead, so a change to the wording is one edit, and adding a time is
// one line.

const CULVERT_REMINDER = "Reminder to complete Culvert and Flag Race!";
const culvertReminder = (id, name, baseHour, day, message = CULVERT_REMINDER) => ({
  id,
  name,
  channelId: sakuChannel,
  channelName: "saku",
  baseHour,
  days: [day],
  category: "reminder",
  description: `Reminds members to complete Culvert and Flag Race.${message === CULVERT_REMINDER ? "" : " (Image)"}`,
  getMessage: () => message,
});

// The Sunday reminder posts an image rather than the text. Discord re-signs its own attachment URLs
// server-side, so this keeps rendering in the channel even when the signature in it looks expired.
const SUNDAY_REMINDER_IMAGE =
  "https://media.discordapp.net/attachments/1147319860481765500/1435854458381668445/image.png?ex=690e23eb&is=690cd26b&hm=67db9a7562919556cccd537f67c07d353ac7658ff7e2ba2f5e42cd1818efa3ca&=&format=webp&quality=lossless";

const JOB_DEFINITIONS = [
  culvertReminder("culvert-flag-mon-am", "Culvert & Flag Reminder (Mon AM)", 8, 1),
  culvertReminder("culvert-flag-mon-pm", "Culvert & Flag Reminder (Mon PM)", 20, 1),
  culvertReminder("culvert-flag-wed-am", "Culvert & Flag Reminder (Wed AM)", 8, 3),
  culvertReminder("culvert-flag-sun-pm", "Culvert & Flag Reminder (Sun PM)", 20, 0, SUNDAY_REMINDER_IMAGE),
  {
    id: "mp-reminder",
    name: "Monster Park Reminder",
    channelId: announcementsChannel,
    channelName: "announcements",
    // The Sunday reset, Saturday 19:00 in a Toronto winter.
    timeZone: RESET_TZ,
    baseHour: 0,
    days: [0],
    category: "mp",
    description: "Reminds members to collect Sunday boxes from Monster Park.",
    getMessage: () => ({
      content: `<@&${ROLES.MONSTER_PARK}>`,
      embeds: [
        new EmbedBuilder()
          .setTitle("Spiegelmann's Watching")
          .setFooter({ text: "Get your EXP coupons!", iconURL: SAKU_ICON })
          .setColor(ACCENT),
      ],
    }),
  },
  {
    id: "culvertping-bee-reminder",
    name: "Culvert Ping Bee Reminder",
    channelId: remindersScanChannel,
    channelName: "reminders-scan",
    baseHour: 20,
    baseMinute: 30,
    days: [2],
    category: "reminder",
    description: "Reminds bees to send the culvert ping via /culvertping.",
    getMessage: () => `<@&${ROLES.BEE}> Reminder to send out the /culvertping!`,
  },
  {
    id: "weekly-checklist",
    name: "Weekly Checklist",
    channelId: remindersScanChannel,
    channelName: "reminders-scan",
    // The weekly Thursday reset, Wednesday 19:00 in a Toronto winter.
    timeZone: RESET_TZ,
    baseHour: 0,
    days: [4],
    category: "reminder",
    type: "checklist",
    description: "Sends the weekly guild management checklist (gskills, scan, etc).",
  },
];

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
// Scheduling helpers

// The five-field cron expression for a job, read in the job's own zone (timeZoneOf).
const cronExpressionOf = (def) => {
  const daysPart = def.days.length > 0 ? def.days.join(",") : "*";
  return `${def.baseMinute ?? 0} ${def.baseHour} * * ${daysPart}`;
};

/**
 * The next time a job fires, as an ISO timestamp in UTC. Worked out by cron itself from the same
 * expression and zone the job runs on, so the panel can never show a different time from the one the
 * job actually fires at.
 */
const computeNextRun = (def) => new CronTime(cronExpressionOf(def), timeZoneOf(def)).sendAt().toUTC().toISO();

/**
 * Stops any jobs already in activeJobs, then creates and starts every job from JOB_DEFINITIONS, each
 * in its own zone. Mutates the activeJobs map in place so callers always hold a live reference.
 */
const startAllJobs = (client, activeJobs) => {
  Object.values(activeJobs).forEach((j) => { try { j.stop(); } catch { /* ignore */ } });
  for (const def of JOB_DEFINITIONS) {
    const schedule = cronExpressionOf(def);
    const zone = timeZoneOf(def);
    const job =
      def.type === "checklist"
        ? new CronJob(schedule, safeTick(def.name, () => sendWeeklyChecklist(client)), null, false, zone)
        : createScheduledJob(client, def.channelId, schedule, def.getMessage(), zone);

    job.start();
    activeJobs[def.id] = job;
  }
};

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

module.exports = { SCHEDULE_TZ, RESET_TZ, JOB_DEFINITIONS, timeZoneOf, cronExpressionOf, computeNextRun, startAllJobs };

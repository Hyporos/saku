// The clock cron reads, pinned so the test is the same on any day and in any host time zone.
const luxon = require(require.resolve("luxon", { paths: [require.resolve("cron")] }));
let now = Date.parse("2026-01-14T12:00:00Z");
luxon.Settings.now = () => now;

const { JOB_DEFINITIONS, SCHEDULE_TZ, RESET_TZ, timeZoneOf, computeNextRun, startAllJobs } = require("../src/scheduling/registry.js");

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
// Decision 21: every scheduled job fires at its Toronto wall-clock time in winter and in summer, with
// no daylight saving switch, and the panel's "next run" is the time the job really fires. Monster Park
// and the weekly checklist are the exception: they fire at the game's reset, 00:00 UTC, all year.
// No database or Discord: the jobs are built but never started.
//
// Run: node tests/scheduleZone.js

let failed = 0;
const check = (name, ok, detail = "") => {
  console.log(`${ok ? "pass" : "FAIL"}  ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failed++;
};

check("the zone is Toronto", SCHEDULE_TZ === "America/Toronto");

// startAllJobs starts each job; this keeps them built but idle.
const jobs = {};
const { CronJob } = require("cron");
const realStart = CronJob.prototype.start;
CronJob.prototype.start = function () {};
startAllJobs({ channels: { cache: new Map() } }, jobs);
CronJob.prototype.start = realStart;
check("every definition has a job", JOB_DEFINITIONS.every((def) => jobs[def.id]));

// The two jobs on the reset, and the UTC day each fires on (Sunday, Thursday).
const ON_RESET = { "mp-reminder": 0, "weekly-checklist": 4 };
check("only Monster Park and the checklist are on the reset", JOB_DEFINITIONS.every((def) => (timeZoneOf(def) === RESET_TZ) === def.id in ON_RESET));
check("every job is in Toronto or UTC", JOB_DEFINITIONS.every((def) => [SCHEDULE_TZ, "UTC"].includes(timeZoneOf(def))));

const inZone = (iso, zone) => luxon.DateTime.fromISO(iso, { zone: "utc" }).setZone(zone);

for (const [season, at] of [["winter", "2026-01-14T12:00:00Z"], ["summer", "2026-07-15T12:00:00Z"]]) {
  now = Date.parse(at);
  for (const def of JOB_DEFINITIONS) {
    const next = computeNextRun(def);
    const fires = jobs[def.id].nextDate().toUTC().toISO();
    if (def.id in ON_RESET) {
      const utc = inZone(next, "UTC");
      check(`${def.id} in ${season}: 00:00 UTC, the reset`, utc.hour === 0 && utc.minute === 0 && utc.weekday % 7 === ON_RESET[def.id], utc.toISO());
    } else {
      const local = inZone(next, SCHEDULE_TZ);
      check(
        `${def.id} in ${season}: ${def.baseHour}:${String(def.baseMinute ?? 0).padStart(2, "0")} Toronto`,
        local.hour === def.baseHour && local.minute === (def.baseMinute ?? 0) && def.days.includes(local.weekday % 7),
        local.toISO()
      );
    }
    check(`...the panel shows when it really fires`, next === fires, `${next} vs ${fires}`);
  }
}

// What GET /admin/scheduled-tasks sends: the zone the others use on top, and each task's own zone.
{
  const express = require("express");
  const router = require("../src/api/scheduledTasks.js");
  const handler = router.stack.find((layer) => layer.route?.path === "/admin/scheduled-tasks").route.stack[0].handle;
  const app = express();
  app.set("cronRegistry", { timeZone: SCHEDULE_TZ, getDefinitions: () => JOB_DEFINITIONS, computeNextRun });
  let body;
  handler({ app }, { json: (b) => { body = b; }, status: () => ({ json: () => {} }) });
  check("the route keeps the top-level zone", body.timeZone === SCHEDULE_TZ);
  check(
    "each task carries its own zone",
    body.tasks.every((t) => t.timeZone === (t.id in ON_RESET ? "UTC" : "America/Toronto")),
    body.tasks.map((t) => `${t.id}=${t.timeZone}`).join(" ")
  );
  check("each task's next run is its own job's", body.tasks.every((t) => t.nextRun === computeNextRun(JOB_DEFINITIONS.find((d) => d.id === t.id))));
}

console.log(failed ? `\n${failed} FAILED` : "\nall passed");
process.exit(failed ? 1 : 0);

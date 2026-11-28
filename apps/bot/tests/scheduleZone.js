// The clock cron reads, pinned so the test is the same on any day and in any host time zone.
const luxon = require(require.resolve("luxon", { paths: [require.resolve("cron")] }));
let now = Date.parse("2026-01-14T12:00:00Z");
luxon.Settings.now = () => now;

const { JOB_DEFINITIONS, SCHEDULE_TZ, computeNextRun, startAllJobs } = require("../src/scheduling/registry.js");

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
// Decision 21: every scheduled job fires at its Toronto wall-clock time in winter and in summer, with
// no daylight saving switch, and the panel's "next run" is the time the job really fires.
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

const toronto = (iso) => luxon.DateTime.fromISO(iso, { zone: "utc" }).setZone(SCHEDULE_TZ);

for (const [season, at] of [["winter", "2026-01-14T12:00:00Z"], ["summer", "2026-07-15T12:00:00Z"]]) {
  now = Date.parse(at);
  for (const def of JOB_DEFINITIONS) {
    const next = computeNextRun(def);
    const local = toronto(next);
    const fires = jobs[def.id].nextDate().toUTC().toISO();
    check(
      `${def.id} in ${season}: ${def.baseHour}:${String(def.baseMinute ?? 0).padStart(2, "0")} Toronto`,
      local.hour === def.baseHour && local.minute === (def.baseMinute ?? 0) && def.days.includes(local.weekday % 7),
      local.toISO()
    );
    check(`...the panel shows when it really fires`, next === fires, `${next} vs ${fires}`);
  }
}

console.log(failed ? `\n${failed} FAILED` : "\nall passed");
process.exit(failed ? 1 : 0);

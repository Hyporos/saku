const { formatWeek } = require("../src/domain/culvert/utils.js");

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
// How Saku writes a week for people (decision 53): "Nov 25", the year only when it is not this year,
// read in UTC whatever zone the bot runs in.
//
// Run: node tests/weekLabel.js

process.env.TZ = "America/Los_Angeles";

let failed = 0;
const check = (name, ok, detail = "") => {
  console.log(`${ok ? "pass" : "FAIL"}  ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failed++;
};
const is = (name, got, want) => check(name, got === want, `got "${got}"`);

const NOW = "2026-12-02T12:00:00Z";
is("a week this year has no year", formatWeek("2026-11-25", NOW), "Nov 25");
is("a single-digit day has no leading zero", formatWeek("2026-11-04", NOW), "Nov 4");
is("a week from last year carries its year", formatWeek("2025-12-31", NOW), "Dec 31, 2025");
is("west of UTC the week does not slip back a day", formatWeek("2026-01-07", NOW), "Jan 7");
is("this year is read in UTC: on Dec 31 late in the evening west of UTC it is already next year", formatWeek("2026-12-30", "2027-01-01T03:00:00Z"), "Dec 30, 2026");
is("from December, a week in January of next year carries its year", formatWeek("2027-01-06", "2026-12-31T12:00:00Z"), "Jan 6, 2027");
is("in January, the January week has no year", formatWeek("2027-01-06", "2027-01-02T12:00:00Z"), "Jan 6");
is("a Date works too", formatWeek(new Date("2026-11-25T00:00:00Z"), NOW), "Nov 25");
is("something that is not a date is shown as given", formatWeek("soon", NOW), "soon");

console.log(failed ? `\n${failed} failed` : "\nall passed");
process.exit(failed ? 1 : 0);

// A host east of UTC is the case that went wrong, so the whole run pretends to be one.
process.env.TZ = "Asia/Tokyo";
const { parseMemberSince } = require("../src/scheduling/jobs.js");

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
// A character's memberSince is "MMM DD, YYYY". It must read as that calendar day in UTC whatever the
// host's timezone, or anniversaries are announced a day early. No database or network.
//
// Run: node tests/anniversary.js

const CASES = [
  ["Jan 05, 2023", "2023-01-05"],
  ["Dec 31, 2022", "2022-12-31"],
  ["Feb 29, 2024", "2024-02-29"],
];

let failed = 0;
for (const [input, expected] of CASES) {
  const got = parseMemberSince(input).format("YYYY-MM-DD");
  const ok = got === expected;
  if (!ok) failed++;
  console.log(`${ok ? "pass" : "FAIL"}  ${input} is ${expected} on a UTC+9 host${ok ? "" : ` (got ${got})`}`);
}

console.log(failed ? `\n${failed} FAILED` : "\nall passed");
process.exit(failed ? 1 : 0);

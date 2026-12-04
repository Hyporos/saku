const { spawnSync } = require("node:child_process");
const path = require("node:path");

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
// Every test that needs no database and no API key, one after another, one line each.
// Left out on purpose: starboard.js and birthdays.js (write rows to a "-test" database), graphWeeks.js
// (reads real weeks) and chatRegression.js (calls the real model, which costs money).
//
// Run: pnpm test (or node tests/run.js)

const TESTS = [
  "anniversary.js",
  "api.js",
  "apiGate.js",
  "birthdayOnce.js",
  "birthdayTiming.js",
  "brand.js",
  "canvas.js",
  "characterMeta.js",
  "characterName.js",
  "characterRestore.js",
  "channelMemory.js",
  "chatLimits.js",
  "chatMemory.js",
  "chatModules.js",
  "chatNotes.js",
  "chatImages.js",
  "chatNames.js",
  "chatReactions.js",
  "chatRequest.js",
  "chatUsage.js",
  "clearOldChatMemory.js",
  "culvertWrites.js",
  "emoteRepair.js",
  "errorReplies.js",
  "event.js",
  "guardUnit.js",
  "hosting.js",
  "levels.js",
  "logTags.js",
  "modelChain.js",
  "ocr.js",
  "pagination.js",
  "permissions.js",
  "rankings.js",
  "scanMatch.js",
  "scoreRoutes.js",
  "say.js",
  "scheduleZone.js",
  "starboardPublic.js",
  "starboardRace.js",
  "summariesToNotes.js",
  "undefinedSymbols.js",
  "weekLabel.js",
  "weekSnapshot.js",
];

let failed = 0;
for (const file of TESTS) {
  const started = Date.now();
  const result = spawnSync(process.execPath, ["--disable-warning=DEP0040", path.join(__dirname, file)], {
    encoding: "utf8",
    timeout: 5 * 60 * 1000,
  });
  const seconds = ((Date.now() - started) / 1000).toFixed(1);
  if (result.status === 0) {
    console.log(`pass  ${file} (${seconds}s)`);
    continue;
  }
  failed++;
  console.log(`FAIL  ${file} (${seconds}s, ${result.error ? result.error.message : `exit ${result.status ?? result.signal}`})`);
  // Only what failed, so a red run says why without scrolling through every pass.
  const output = `${result.stdout ?? ""}${result.stderr ?? ""}`.split("\n");
  const lines = output.filter((line) => /FAIL|Error|error/.test(line)).slice(0, 20);
  for (const line of lines.length ? lines : output.slice(-20)) console.log(`      ${line}`);
}

console.log(failed ? `\n${failed} of ${TESTS.length} FAILED` : `\nall ${TESTS.length} passed`);
process.exit(failed ? 1 : 0);

const fs = require("node:fs");
const path = require("node:path");
const { TAGS } = require("../src/lib/log.js");

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
// Tags are plain strings at the call site, which is what keeps logging cheap to write. The cost is
// that a typo invents a category silently: log.info("CHATT", …) still prints, and nothing would ever
// point out that a subsystem's lines had quietly split in two. This is the check that would.
//
// It also fails on a bare console.* anywhere in src/, which is how the codebase drifted into eight
// competing prefixes in the first place.
//
// Run: node tests/logTags.js

const SRC = path.join(__dirname, "..", "src");
const known = new Set(TAGS);

const walk = (dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? walk(p) : p.endsWith(".js") ? [p] : [];
  });

const badTags = [];
const strays = [];
const usage = new Map();

for (const file of walk(SRC)) {
  const rel = path.relative(SRC, file).replace(/\\/g, "/");
  const text = fs.readFileSync(file, "utf8");

  for (const [, level, tag] of text.matchAll(/\blog\.(debug|info|warn|error)\(\s*"([^"]*)"/g)) {
    usage.set(tag, (usage.get(tag) ?? 0) + 1);
    if (!known.has(tag)) badTags.push(`${rel}: log.${level}("${tag}", …)`);
  }

  // lib/log.js is the one place allowed to touch console directly.
  if (rel === "lib/log.js") continue;
  for (const [match] of text.matchAll(/\bconsole\.(log|warn|error|info|debug)\(/g)) {
    strays.push(`${rel}: ${match}`);
  }
}

let failed = 0;

if (badTags.length) {
  failed++;
  console.log(`FAIL  unknown tags (add them to TAGS in lib/log.js, or fix the typo):`);
  for (const b of badTags) console.log(`        ${b}`);
} else {
  console.log("pass  every tag used is declared in lib/log.js");
}

if (strays.length) {
  failed++;
  console.log(`FAIL  ${strays.length} bare console call(s) outside lib/log.js:`);
  for (const s of strays.slice(0, 15)) console.log(`        ${s}`);
} else {
  console.log("pass  no bare console calls outside lib/log.js");
}

// Not a failure, just visibility: a tag nobody uses is dead weight in the list.
const unused = TAGS.filter((t) => !usage.has(t));
if (unused.length) console.log(`note  declared but unused: ${unused.join(", ")}`);

console.log("\nlog lines by tag:");
for (const [tag, n] of [...usage.entries()].sort((a, b) => b[1] - a[1])) {
  console.log(`  ${tag.padEnd(9)} ${n}`);
}

console.log(failed ? `\n${failed} check(s) failed` : "\nall passed");
process.exit(failed ? 1 : 0);

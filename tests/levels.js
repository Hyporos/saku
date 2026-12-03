const assert = require("node:assert");
const { getRequiredExp } = require("../src/config/levels.js");

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
// The XP curve runs on nearly every message and a mistake in it is invisible: nothing errors,
// everyone just levels at the wrong rate. No database or network, so this is safe to run any time.
// (The curve lives in config/levels.js; ranking needs MongoDB and is not covered here.)
//
// Run: node tests/levels.js

let failed = 0;
const check = (name, fn) => {
  try {
    fn();
    console.log(`pass  ${name}`);
  } catch (err) {
    failed++;
    console.log(`FAIL  ${name}\n      ${err.message}`);
  }
};

check("level 1 costs the starting 75", () => assert.strictEqual(getRequiredExp(1), 75));

check("each level costs 100 more than the last", () => {
  assert.strictEqual(getRequiredExp(2), 175);
  assert.strictEqual(getRequiredExp(3), 275);
  assert.strictEqual(getRequiredExp(50) - getRequiredExp(49), 100);
});

check("the curve is 75 + 100n all the way up", () => {
  for (let level = 1; level <= 100; level++) {
    assert.strictEqual(getRequiredExp(level), 75 + (level - 1) * 100, `level ${level}`);
  }
});

check("past the table it is Infinity, so the level-up branch can never fire", () =>
  assert.strictEqual(getRequiredExp(101), Infinity)
);

check("a nonsense level is Infinity, not a wrapped array read", () => {
  assert.strictEqual(getRequiredExp(0), Infinity);
  assert.strictEqual(getRequiredExp(-1), Infinity);
});

check("one message can never be worth two levels", () => {
  const MAX_XP_PER_MESSAGE = 40;
  assert.ok(MAX_XP_PER_MESSAGE < getRequiredExp(1), "the cheapest level costs less than one message");
});

check("KNOWN: the cap is really 101, because level 100 still has a price", () => {
  assert.notStrictEqual(getRequiredExp(100), Infinity);
  assert.strictEqual(getRequiredExp(101), Infinity);
});

console.log(failed ? `\n${failed} failed` : "\nall passed");
process.exit(failed ? 1 : 0);

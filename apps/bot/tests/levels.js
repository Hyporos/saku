require("dotenv").config();
const mongoose = require("mongoose");
const assert = require("node:assert");
const userSchema = require("../src/schemas/userSchema.js");
const { getRequiredExp } = require("../src/config/levels.js");
const { getDiscordUser, getDiscordUserRank } = require("../src/domain/levels.js");

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
// The XP curve runs on nearly every message in the server and had no test at all. It is also the
// kind of code where a mistake is invisible: nothing errors, everyone just levels at the wrong rate,
// and by the time it is noticed hundreds of people are sitting on the wrong number.
//
// Ranking is exercised against the real database with throwaway users, the same way the starboard
// suite works, because the tie-breaking is the part worth pinning and it lives in the query.
//
// Run: node tests/levels.js

const TEST_IDS = ["980000000000000001", "980000000000000002", "980000000000000003"];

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
const checkAsync = async (name, fn) => {
  try {
    await fn();
    console.log(`pass  ${name}`);
  } catch (err) {
    failed++;
    console.log(`FAIL  ${name}\n      ${err.message}`);
  }
};

// ⎯⎯ The curve ⎯⎯ //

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
// A level of 0 or below should not read off the end of the array into a real number.
check("a nonsense level is Infinity, not a wrapped array read", () => {
  assert.strictEqual(getRequiredExp(0), Infinity);
  assert.strictEqual(getRequiredExp(-1), Infinity);
});

// The XP grant is 15-40 per message and the cheapest level costs 75, so a single message can never
// carry someone through two levels. messageCreate only ever levels once per message, and this is
// what makes that safe.
check("one message can never be worth two levels", () => {
  const MAX_XP_PER_MESSAGE = 40;
  assert.ok(MAX_XP_PER_MESSAGE < getRequiredExp(1), "the cheapest level costs less than one message");
});

// MAX_LEVEL is 100, but level 100 still has a finite requirement, so someone who fills it is pushed
// to 101 and only stops there. Pinned as the real behaviour rather than the intended cap.
check("KNOWN: the cap is really 101, because level 100 still has a price", () => {
  assert.notStrictEqual(getRequiredExp(100), Infinity);
  assert.strictEqual(getRequiredExp(101), Infinity);
});

// ⎯⎯ Ranking ⎯⎯ //

(async () => {
  await mongoose.connect(process.env.MONGO_URI);
  await userSchema.deleteMany({ _id: { $in: TEST_IDS } });

  await checkAsync("an unknown user has no record", async () => {
    assert.strictEqual(await getDiscordUser("000000000000000000"), null);
  });

  await checkAsync("rank counts everyone ahead, then adds one", async () => {
    // Nobody real can reach level 999, so these three are the whole population above the field.
    await userSchema.create([
      { _id: TEST_IDS[0], level: 999, exp: 500 },
      { _id: TEST_IDS[1], level: 999, exp: 900 },
      { _id: TEST_IDS[2], level: 998, exp: 100 },
    ]);
    // Highest exp at the top level is first among them.
    assert.strictEqual(await getDiscordUserRank({ level: 999, exp: 900 }), 1);
  });

  await checkAsync("exp breaks a tie within the same level", async () => {
    const lower = await getDiscordUserRank({ level: 999, exp: 500 });
    const higher = await getDiscordUserRank({ level: 999, exp: 900 });
    assert.ok(higher < lower, `higher exp should rank ahead (${higher} vs ${lower})`);
  });

  await checkAsync("level outranks exp", async () => {
    // 998 with more exp still sits behind both 999s.
    const rank = await getDiscordUserRank({ level: 998, exp: 100000 });
    assert.strictEqual(rank, 3, "two people at a higher level should be ahead regardless of exp");
  });

  await checkAsync("a user found by id comes back with their level", async () => {
    const user = await getDiscordUser(TEST_IDS[0]);
    assert.ok(user, "the seeded user should be found");
    assert.strictEqual(user.level, 999);
  });

  await userSchema.deleteMany({ _id: { $in: TEST_IDS } });
  console.log(failed ? `\n${failed} failed` : "\nall passed");
  await mongoose.disconnect();
  process.exit(failed ? 1 : 0);
})();

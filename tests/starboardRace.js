const path = require("node:path");
const assert = require("node:assert");
const { fakeModel, inject } = require("./fakeModel.js");

// Injected before the starboard loads, so this runs with no database.
const rows = inject(path.join(__dirname, "../src/schemas/starboardSchema.js"), fakeModel()).rows;
const { syncStarboard, STAR_EMOJI_ID, STARBOARD_CHANNEL_ID } = require("../src/domain/starboard.js");

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
// A star that lands while the same message is already being synced. The second sync used to be
// dropped, so when the running one had already read the reactors, the tenth star was never counted
// and the message never reached the board. No database or network, so this is safe to run any time.
//
// Run: node tests/starboardRace.js

const MESSAGE = "990000000000000002";
const people = (n) => Array.from({ length: n }, (_, i) => ({ id: `u${i}`, bot: false }));

function stubBoard() {
  const board = { sent: [], edits: [], posts: new Map(), nextId: 1 };
  board.send = async (payload) => {
    const id = `post${board.nextId++}`;
    board.sent.push({ id, ...payload });
    board.posts.set(id, { id, edit: async (p) => board.edits.push({ id, ...p }) });
    return board.posts.get(id);
  };
  board.messages = { fetch: async (id) => board.posts.get(id) ?? Promise.reject(new Error("Unknown Message")), delete: async () => {} };
  return board;
}

// Each fetch reads the reactors as they are when it is called, then waits for `gate` before answering,
// which is the window a real paginated fetch leaves open.
function stubMessage(reactors, board, gate) {
  const star = {
    emoji: { id: STAR_EMOJI_ID },
    users: {
      fetch: async () => {
        const seen = reactors.slice(0, 100);
        await gate.wait();
        return { size: seen.length, values: () => seen.values(), lastKey: () => seen.at(-1)?.id };
      },
    },
  };
  return {
    id: MESSAGE,
    content: "a starred message",
    channelId: "111111111111111112",
    guildId: "719788426022617138",
    createdAt: new Date("2026-07-01T12:00:00Z"),
    author: { id: "222222222222222223", username: "starred", displayName: "Starred", displayAvatarURL: () => "https://example.invalid/a.png" },
    member: { displayName: "Starred" },
    attachments: new Map(),
    // A channel everyone can see, so the message is allowed onto the board.
    channel: { isThread: () => false, guild: { roles: { everyone: {} } }, permissionsFor: () => ({ has: () => true }) },
    reactions: { cache: { values: () => [star].values(), find: (fn) => [star].find(fn) } },
    guild: { channels: { cache: { get: (id) => (id === STARBOARD_CHANNEL_ID ? board : undefined) } } },
  };
}

function gateOnce() {
  let open;
  const first = new Promise((resolve) => (open = resolve));
  let calls = 0;
  return { wait: () => (calls++ === 0 ? first : Promise.resolve()), open: () => open() };
}

let failed = 0;
const check = async (name, fn) => {
  try {
    await fn();
    console.log(`pass  ${name}`);
  } catch (err) {
    failed++;
    console.log(`FAIL  ${name}\n      ${err.message}`);
  }
};

(async () => {
  await check("a star that lands mid-sync is counted", async () => {
    const board = stubBoard();
    const gate = gateOnce();
    const reactors = people(9);
    const msg = stubMessage(reactors, board, gate);

    const first = syncStarboard(msg, { reason: "star added" });
    await new Promise((resolve) => setImmediate(resolve)); // the first sync is now waiting on Discord
    reactors.push({ id: "u9", bot: false });
    const second = syncStarboard(msg, { reason: "star added" });
    gate.open();
    await Promise.all([first, second]);

    assert.strictEqual(board.sent.length, 1, `expected one post, got ${board.sent.length}`);
    assert.match(board.sent[0].content, /\*\*10\*\*/);
    assert.strictEqual(rows.get(MESSAGE)?.count, 10, "the row does not hold the tenth star");
  });

  await check("a burst of stars mid-sync still posts only once", async () => {
    rows.clear();
    const board = stubBoard();
    const gate = gateOnce();
    const reactors = people(9);
    const msg = stubMessage(reactors, board, gate);

    const running = [syncStarboard(msg)];
    await new Promise((resolve) => setImmediate(resolve));
    for (let i = 9; i < 13; i++) {
      reactors.push({ id: `u${i}`, bot: false });
      running.push(syncStarboard(msg));
    }
    gate.open();
    await Promise.all(running);

    assert.strictEqual(board.sent.length, 1, `raced into ${board.sent.length} posts`);
    assert.strictEqual(rows.get(MESSAGE)?.count, 13);
  });

  await check("a live removal queued behind the boot sweep still comes down", async () => {
    rows.clear();
    const board = stubBoard();
    const deleted = [];
    board.messages.delete = async (id) => deleted.push(id);
    const gate = gateOnce();
    const reactors = people(12);
    const msg = stubMessage(reactors, board, gate);
    rows.set(MESSAGE, { _id: MESSAGE, starboardId: "post0", count: 12, starrers: reactors.map((r) => r.id) });

    const running = [syncStarboard(msg, { reason: "star added" })];
    await new Promise((resolve) => setImmediate(resolve));
    reactors.splice(5);
    running.push(syncStarboard(msg, { reason: "star removed" }));
    running.push(syncStarboard(msg, { reason: "startup", allowRemoval: false }));
    gate.open();
    await Promise.all(running);

    assert.deepStrictEqual(deleted, ["post0"], "the post stayed up after the removal was queued");
    assert.strictEqual(rows.has(MESSAGE), false);
  });

  console.log(failed ? `\n${failed} failed` : "\nall passed");
  process.exit(failed ? 1 : 0);
})();

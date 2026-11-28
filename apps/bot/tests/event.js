const path = require("node:path");
const { fakeModel, inject } = require("./fakeModel.js");

// Injected before the command loads, so this runs with no database.
const events = inject(path.join(__dirname, "../src/schemas/eventSchema.js"), fakeModel());
const event = require("../src/commands/event/event.js");
const { CHANNELS, ROLES } = require("../src/config/ids.js");

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
// /event add and subtract: counts must be positive, a total never goes below zero, and two adds that
// land together are both kept. No database or network, so this is safe to run any time.
//
// Run: node tests/event.js

let failed = 0;
const check = (name, ok, detail = "") => {
  console.log(`${ok ? "pass" : "FAIL"}  ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failed++;
};

const MEMBER = "300000000000000001";
const BEE = "300000000000000002";

const run = async (sub, { count, user = null, by = MEMBER, bee = false } = {}) => {
  const replies = [];
  await event.execute({
    channelId: CHANNELS.EVENT,
    user: { id: by },
    member: { roles: { cache: { has: (id) => bee && id === ROLES.BEE } } },
    options: { getSubcommand: () => sub, getInteger: () => count, getUser: () => (user ? { id: user } : null) },
    reply: async (p) => replies.push(typeof p === "string" ? p : p.content),
  });
  return replies[0] ?? "";
};

(async () => {
  const options = Object.fromEntries(event.data.toJSON().options.map((o) => [o.name, o.options]));
  const min = (sub) => options[sub].find((o) => o.name === "count").min_value;
  check("add takes no count below 1", min("add") === 1, `min_value=${min("add")}`);
  check("subtract takes no count below 1", min("subtract") === 1, `min_value=${min("subtract")}`);

  await run("add", { count: 5 });
  check("a first add creates the total", events.rows.get(MEMBER)?.mobcount === 5);

  await Promise.all([run("add", { count: 3 }), run("add", { count: 4, user: MEMBER, by: BEE, bee: true })]);
  check("two adds at once are both kept", events.rows.get(MEMBER)?.mobcount === 12, `got ${events.rows.get(MEMBER)?.mobcount}`);

  const reply = await run("subtract", { count: 50, user: MEMBER, by: BEE, bee: true });
  check("subtracting more than the total floors at zero", events.rows.get(MEMBER)?.mobcount === 0, `got ${events.rows.get(MEMBER)?.mobcount}`);
  check("...and says so", /now have 0 mobs/.test(reply), reply);

  const missing = await run("subtract", { count: 1, user: "300000000000000009", by: BEE, bee: true });
  check("subtracting from someone with no total creates nothing", !events.rows.has("300000000000000009") && /not found/.test(missing));

  const refused = await run("add", { count: 1, user: BEE });
  check("a member cannot add to someone else", /do not have permission/.test(refused) && !events.rows.has(BEE));

  console.log(failed ? `\n${failed} FAILED` : "\nall passed");
  process.exit(failed ? 1 : 0);
})();

const { MessageFlags } = require("discord.js");
const { loadCommands } = require("../src/lib/loadCommands.js");

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
// Access used to live in hardcoded name lists inside interactionCreate.js, where nothing failed when
// they drifted from reality. It now comes off each command module, and this checks that every command
// still declares what it is meant to and that the gate resolves it the same way the event does.

let failures = 0;
const check = (name, ok, detail = "") => {
  console.log(`${ok ? "pass" : "FAIL"}  ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures++;
};

// The same loader the bot and deploy-commands use, so this sees exactly the commands they register.
const commands = new Map(loadCommands().map((command) => [command.data.name, command]));

// The real gate, driven with fake interactions rather than re-implemented here.
const interactionCreate = require("../src/events/interactionCreate.js");
const { refusal, tierOf } = interactionCreate;
const { ROLES, USERS } = require("../src/config/ids.js");

const fakeInteraction = ({ bee = false, friend = false, owner = false, dm = false } = {}, subcommand = null) => {
  const roles = new Set([...(bee ? [ROLES.BEE] : []), ...(friend ? [ROLES.FRIEND] : [])]);
  return {
    user: { id: owner ? USERS.OWNER : "100000000000000001" },
    member: dm ? null : { roles: { cache: { has: (id) => roles.has(id) } } },
    inGuild: () => !dm,
    options: { getSubcommand: () => subcommand },
  };
};
const allowed = (command, who = {}, subcommand = null) => refusal(command, fakeInteraction(who, subcommand)) === null;

// ⎯⎯ Every tier is a value the gate understands ⎯⎯ //
const VALID = ["public", "bee", "owner"];
for (const [name, command] of commands) {
  if (command.tier && !VALID.includes(command.tier)) check(`${name} has a valid tier`, false, command.tier);
  for (const [sub, tier] of Object.entries(command.tiers ?? {})) {
    if (!VALID.includes(tier)) check(`${name} ${sub} has a valid tier`, false, tier);
  }
}
check("every declared tier is public/bee/owner", failures === 0);

// ⎯⎯ Bee commands ⎯⎯ //
for (const name of ["character", "exception", "scan", "culvertping", "finalize", "wos", "export", "say", "weekly"]) {
  const command = commands.get(name);
  check(`/${name} is bee`, command && tierOf(command) === "bee", command ? tierOf(command) : "MISSING");
}

// ⎯⎯ Owner ⎯⎯ //
check("/reload is owner", tierOf(commands.get("reload")) === "owner");
check("...and a bee cannot use it", !allowed(commands.get("reload"), { bee: true }));
check("...but the owner can", allowed(commands.get("reload"), { owner: true }));

// ⎯⎯ The subcommand case the old gate could never reach ⎯⎯ //
const event = commands.get("event");
check("/event is public overall", tierOf(event) === "public");
check("/event subtract is bee", tierOf(event, "subtract") === "bee");
check("...a member is refused subtract", !allowed(event, {}, "subtract"));
check("...a bee is allowed subtract", allowed(event, { bee: true }, "subtract"));
check("...but a member can still use /event add", allowed(event, {}, "add"));

// ⎯⎯ Culvert vs friends ⎯⎯ //
const culvert = commands.get("culvert");
check("/culvert is a culvert command", Boolean(culvert.culvert));
check("...refused to friends", !allowed(culvert, { friend: true }, "gpq"));
check("...allowed to members", allowed(culvert, {}, "gpq"));
check("/roll is not culvert, so friends keep it", allowed(commands.get("roll"), { friend: true }));

// ⎯⎯ A bee command refuses a plain member ⎯⎯ //
check("a member cannot use /character", !allowed(commands.get("character"), {}));
check("a bee can", allowed(commands.get("character"), { bee: true }));
check("the owner can", allowed(commands.get("character"), { owner: true }));

// ⎯⎯ A public subcommand inside a bee command ⎯⎯ //
const character = commands.get("character");
check("/character group is public", tierOf(character, "group") === "public");
check("...a member can use it", allowed(character, {}, "group"));
check("...a friend still cannot (culvert)", !allowed(character, { friend: true }, "group"));
check("...but a member still cannot use /character link", !allowed(character, {}, "link"));

// ⎯⎯ Outside the server ⎯⎯ //
// A DM has no member, so the old gate read roles off null and the rejection took the whole bot down.
check("a bee command in a DM is refused, not thrown", refusal(commands.get("scan"), fakeInteraction({ dm: true })) === "Error - Use this command in the server");
check("...even for the owner", !allowed(commands.get("scan"), { dm: true, owner: true }));
check("a culvert command in a DM is refused", !allowed(commands.get("culvert"), { dm: true }, "gpq"));
check("a public command still runs in a DM", allowed(commands.get("roll"), { dm: true }));

// ⎯⎯ /help lists every command, with the tier the gate enforces ⎯⎯ //
// Nothing fails when help.js drifts, so this is the only thing that notices.
const { COMMANDS: HELP } = require("../src/commands/utility/help.js");
const helpByName = new Map(HELP.map((entry) => [entry.name, entry]));
const helpTier = (entry) => (entry.owner ? "owner" : entry.bee ? "bee" : "public");
const known = new Set();
const failuresBeforeHelp = failures;
for (const [name, command] of commands) {
  known.add(name);
  const subs = (command.data.toJSON().options ?? []).filter((o) => o.type === 1).map((o) => o.name);
  for (const sub of subs) known.add(`${name} ${sub}`);
  // A command documented as one entry (like /weekly) covers its subcommands; otherwise each needs its own.
  const keys = helpByName.has(name) ? [[name, null]] : subs.length ? subs.map((sub) => [`${name} ${sub}`, sub]) : [[name, null]];
  for (const [key, sub] of keys) {
    const entry = helpByName.get(key);
    if (!entry) check(`/${key} has a /help entry`, false, "missing");
    else if (helpTier(entry) !== tierOf(command, sub)) check(`/${key} help flag matches its tier`, false, `help=${helpTier(entry)} tier=${tierOf(command, sub)}`);
  }
}
for (const entry of HELP) {
  if (!known.has(entry.name)) check(`/help entry /${entry.name} is a real command`, false, "no such command");
}
check("/help covers every command with the right tier", failures === failuresBeforeHelp);

// ⎯⎯ A failing command still answers ⎯⎯ //
const runThrowing = async ({ deferred, ephemeral = false }) => {
  const calls = [];
  const interaction = {
    ...fakeInteraction({ bee: true }),
    commandName: "boom",
    deferred,
    ephemeral,
    replied: false,
    isChatInputCommand: () => true,
    client: { commands: new Map([["boom", { tier: "bee", execute: async () => { throw new Error("boom"); } }]]) },
    reply: async (p) => calls.push(["reply", p]),
    editReply: async (p) => calls.push(["editReply", p]),
    deleteReply: async () => calls.push(["deleteReply"]),
    followUp: async (p) => calls.push(["followUp", p]),
  };
  const error = console.error;
  console.error = () => {};
  await interactionCreate.execute(interaction);
  console.error = error;
  return calls;
};

// ⎯⎯ Description tags agree with the gate ⎯⎯ //
for (const [name, command] of commands) {
  const description = command.data.toJSON().description;
  const tagged = /\[(BEE|OWNER)\]/.test(description);
  const restricted = tierOf(command) !== "public";
  if (tagged !== restricted) {
    check(`/${name}: description tag matches its tier`, false, `tagged=${tagged} tier=${tierOf(command)}`);
  }
}
// Subcommands too: Discord lists each one with its own description, without the parent's tag.
for (const [name, command] of commands) {
  for (const sub of command.data.toJSON().options ?? []) {
    if (sub.type !== 1) continue;
    const tagged = /\[(BEE|OWNER)\]/.test(sub.description);
    const restricted = tierOf(command, sub.name) !== "public";
    if (tagged !== restricted) {
      check(`/${name} ${sub.name}: description tag matches its tier`, false, `tagged=${tagged} tier=${tierOf(command, sub.name)}`);
    }
  }
}
check("every [BEE]/[OWNER] tag matches the enforced tier", true);

(async () => {
  const only = (p) => Boolean(p.flags & MessageFlags.Ephemeral);
  const quiet = await runThrowing({ deferred: true, ephemeral: true });
  check("a command that throws after deferring only-you edits the reply", quiet.length === 1 && quiet[0][0] === "editReply");
  const loud = await runThrowing({ deferred: true });
  check(
    "...after deferring in public, the placeholder goes and the error is only-you",
    loud.map((c) => c[0]).join(",") === "deleteReply,followUp" && only(loud[1][1])
  );
  const fresh = await runThrowing({ deferred: false });
  check("...and one that throws before replying replies only-you", fresh.length === 1 && fresh[0][0] === "reply" && only(fresh[0][1]));

  console.log(failures ? `\n${failures} FAILED` : "\nall passed");
  process.exit(failures ? 1 : 0);
})();

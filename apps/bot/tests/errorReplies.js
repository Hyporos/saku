const fs = require("node:fs");
const path = require("node:path");
const acorn = require("acorn");
const { MessageFlags } = require("discord.js");
const { replyError } = require("../src/lib/replies.js");

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
// Every error is seen only by the person who ran the command, the button, the menu or the form
// (decision 53). Two halves: replyError behaves in each state an interaction can be in, and no command
// or event sends an error through reply, editReply, followUp or update directly.
//
// Run: node tests/errorReplies.js

let failures = 0;
const check = (name, ok, detail = "") => {
  console.log(`${ok ? "pass" : "FAIL"}  ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures++;
};

// ⎯⎯ replyError ⎯⎯ //

const fake = ({ deferred = false, replied = false, ephemeral = false, component = false } = {}) => {
  const calls = [];
  return {
    calls,
    deferred,
    replied,
    ephemeral,
    isMessageComponent: () => component,
    isModalSubmit: () => false,
    reply: async (p) => calls.push(["reply", p]),
    editReply: async (p) => calls.push(["editReply", p]),
    deleteReply: async () => calls.push(["deleteReply"]),
    followUp: async (p) => calls.push(["followUp", p]),
  };
};
const only = (p) => Boolean(p?.flags & MessageFlags.Ephemeral);
const steps = (i) => i.calls.map((c) => c[0]).join(",");

(async () => {
  let i = fake();
  await replyError(i, "Error - Nope");
  check("not answered yet: an only-you reply", steps(i) === "reply" && only(i.calls[0][1]) && i.calls[0][1].content === "Error - Nope");

  i = fake({ deferred: true, ephemeral: true });
  await replyError(i, "Error - Nope");
  check("deferred only-you: the reply becomes the error", steps(i) === "editReply" && i.calls[0][1].content === "Error - Nope");
  check("...and anything that was on it is cleared", i.calls[0][1].components.length === 0 && i.calls[0][1].embeds.length === 0);

  i = fake({ deferred: true });
  await replyError(i, "Error - Nope");
  check("deferred in public: the placeholder is deleted, the error follows only-you", steps(i) === "deleteReply,followUp" && only(i.calls[1][1]));

  i = fake({ replied: true });
  await replyError(i, "Error - Nope");
  check("a public loading line is deleted too", steps(i) === "deleteReply,followUp" && only(i.calls[1][1]));

  i = fake({ deferred: true, component: true });
  await replyError(i, "Error - Nope");
  check("a button on a public panel: the panel stays, the error follows only-you", steps(i) === "followUp" && only(i.calls[0][1]));

  i = fake({ component: true });
  await replyError(i, { content: "Error - Nope", ephemeral: false });
  check("an ephemeral: false passed in cannot make it public", steps(i) === "reply" && only(i.calls[0][1]) && !("ephemeral" in i.calls[0][1]));

  // ⎯⎯ No error leaves another way ⎯⎯ //

  const ROOT = path.join(__dirname, "../src");
  const walk = (dir, out = []) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full, out);
      else if (entry.name.endsWith(".js")) out.push(full);
    }
    return out;
  };
  const files = ["commands", "events", "domain", "lib", "scheduling"].flatMap((d) => walk(path.join(ROOT, d)));

  const REPLY_METHODS = new Set(["reply", "editReply", "followUp", "update"]);
  const startsError = (node) =>
    (node.type === "Literal" && typeof node.value === "string" && node.value.startsWith("Error - ")) ||
    (node.type === "TemplateLiteral" && node.quasis[0].value.cooked.startsWith("Error - "));

  // Every node under `node`, without descending into nested functions (their own replies are checked
  // where they are called) or into a panel's `note:`, the line a public panel shows in place of its
  // picture (the graph that cannot show rank yet), which is part of the panel, not an error reply.
  function* nodes(node) {
    if (!node || typeof node.type !== "string") return;
    if (node.type === "Property" && !node.computed && node.key.name === "note") return;
    yield node;
    for (const [key, value] of Object.entries(node)) {
      if (key === "type" || key === "start" || key === "end") continue;
      if (Array.isArray(value)) for (const v of value) yield* nodes(v);
      else if (value && typeof value.type === "string") {
        if (/Function/.test(value.type)) continue;
        yield* nodes(value);
      }
    }
  }
  function* everything(node) {
    if (!node || typeof node.type !== "string") return;
    yield node;
    for (const [key, value] of Object.entries(node)) {
      if (key === "type") continue;
      if (Array.isArray(value)) for (const v of value) yield* everything(v);
      else if (value && typeof value.type === "string") yield* everything(value);
    }
  }

  const offenders = [];
  for (const file of files) {
    if (file.endsWith(path.join("lib", "replies.js"))) continue;
    const source = fs.readFileSync(file, "utf8");
    const ast = acorn.parse(source, { ecmaVersion: "latest", sourceType: "script", locations: true, allowHashBang: true });

    // Names declared with an error line in their value: `const FAILED = "Error - ..."`.
    const errorNames = new Set();
    for (const node of everything(ast)) {
      if (node.type === "VariableDeclarator" && node.id.type === "Identifier" && node.init && [...nodes(node.init)].some(startsError)) {
        errorNames.add(node.id.name);
      }
    }

    for (const node of everything(ast)) {
      if (node.type !== "CallExpression" || node.callee.type !== "MemberExpression") continue;
      if (!REPLY_METHODS.has(node.callee.property.name)) continue;
      const inside = node.arguments.flatMap((a) => [...nodes(a)]);
      const carries = inside.some(
        (n) =>
          startsError(n) ||
          (n.type === "Identifier" && errorNames.has(n.name)) ||
          (n.type === "MemberExpression" && !n.computed && n.property.name === "error")
      );
      if (carries) offenders.push(`${path.relative(ROOT, file)}:${node.loc.start.line} ${node.callee.property.name}`);
    }
  }
  check("every error reply goes through replyError", offenders.length === 0, offenders.join("; "));

  console.log(failures ? `\n${failures} FAILED` : "\nall passed");
  process.exit(failures ? 1 : 0);
})();

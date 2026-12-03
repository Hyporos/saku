const culvertSchema = require("../src/schemas/culvertSchema.js");
const weekSchema = require("../src/schemas/weekSchema.js");
const router = require("../src/api/scores.js");

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
// The panel's edit and delete by name land on the named character, not on another character of the
// same member who also has a score that week. Mongo's "characters.$" is only the named one when the
// name and the week are one $elemMatch; the stand-in below answers any other shape with the first
// character holding a score that week, the way two separate conditions can. No database.
//
// Run: node tests/scoreRoutes.js

let failures = 0;
const check = (name, ok, detail = "") => {
  console.log(`${ok ? "pass" : "FAIL"}  ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures++;
};

const WEEK = "2026-11-18";
const member = {
  _id: "111",
  characters: [
    { name: "Alt", scores: [{ date: WEEK, score: 10 }] },
    { name: "Main", scores: [{ date: WEEK, score: 500 }] },
  ],
};
const writes = [];
culvertSchema.findOne = (filter) => {
  const rule = filter.characters?.$elemMatch;
  const re = rule ? new RegExp(rule.name.$regex, rule.name.$options) : null;
  const character = rule
    ? member.characters.find((c) => re.test(c.name) && c.scores.some((s) => s.date === rule["scores.date"]))
    : member.characters.find((c) => c.scores.some((s) => s.date === filter["characters.scores.date"]));
  return { lean: async () => (character ? { characters: [character] } : null) };
};
culvertSchema.updateOne = async (filter, update, options) => {
  writes.push({ filter, update, options });
  return { matchedCount: 1 };
};
culvertSchema.find = () => ({ lean: async () => [] });
weekSchema.findOne = () => ({ lean: async () => null });

const handler = (method, routePath) =>
  router.stack.find((layer) => layer.route?.path.startsWith(routePath) && layer.route.methods[method]).route.stack[0].handle;

const call = async (method, character, body = {}) => {
  const res = { code: 200, status(c) { this.code = c; return this; }, json() { return this; } };
  await handler(method, "/admin/scores/:character/:date")({ params: { character, date: WEEK }, body, headers: {} }, res);
  return res.code;
};

(async () => {
  writes.length = 0;
  const edited = await call("patch", "main", { score: 600 });
  const editTarget = writes[0]?.options?.arrayFilters?.[0]?.["c.name"];
  check("an edit by name writes the named character", edited === 200 && editTarget === "Main", `wrote ${editTarget}`);

  writes.length = 0;
  await call("delete", "Main");
  const deleteTarget = writes[0]?.filter?.["characters.name"];
  check("a delete by name pulls from the named character", deleteTarget === "Main", `pulled from ${deleteTarget}`);

  console.log(failures === 0 ? "\nall passed" : `\n${failures} failed`);
  process.exit(failures === 0 ? 0 : 1);
})();

const culvertSchema = require("../src/schemas/culvertSchema.js");
const exceptionSchema = require("../src/schemas/exceptionSchema.js");
const actionLogSchema = require("../src/schemas/actionLogSchema.js");
const { unlinkCharacter } = require("../src/domain/culvert/roster.js");
const router = require("../src/api/characters.js");
const usersRouter = require("../src/api/users.js");
const userSchema = require("../src/schemas/userSchema.js");

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
// Unlink and restore, from /character and from the panel, are one pair of functions: an unlink from
// either leaves a snapshot the Archived view lists and a restore puts back with its scores and scan
// exceptions, and every refusal holds. The three collections are in-memory stand-ins that answer the
// query shapes these paths send. No database.
//
// Run: node tests/characterRestore.js

let failures = 0;
const check = (name, ok, detail = "") => {
  console.log(`${ok ? "pass" : "FAIL"}  ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures++;
};

// ⎯⎯ Stand-ins ⎯⎯ //

let members = [];
let exceptions = [];
let log = [];
let logId = 0;

const copy = (value) => JSON.parse(JSON.stringify(value));
const matches = (rule, value) => {
  if (rule && typeof rule === "object" && "$regex" in rule) return new RegExp(rule.$regex, rule.$options).test(String(value ?? ""));
  if (rule && typeof rule === "object" && "$ne" in rule) return value !== rule.$ne && value !== undefined;
  return rule === value;
};
const memberMatches = (filter, doc) =>
  (filter._id === undefined || filter._id === doc._id) &&
  (filter["characters.name"] === undefined || doc.characters.some((c) => matches(filter["characters.name"], c.name)));
const lean = (value) => ({ lean: async () => copy(value) });

culvertSchema.findOne = (filter) => {
  const doc = members.find((m) => memberMatches(filter, m));
  if (!doc) return lean(null);
  const character = doc.characters.find((c) => matches(filter["characters.name"], c.name));
  return lean({ _id: doc._id, characters: [character] });
};
culvertSchema.findById = (id) => lean(members.find((m) => m._id === id) ?? null);
culvertSchema.find = () => lean(members);
culvertSchema.exists = async (filter) => (members.some((m) => memberMatches(filter, m)) ? { _id: 1 } : null);
culvertSchema.findByIdAndUpdate = async (id, update) => {
  const doc = members.find((m) => m._id === id);
  if (!doc) return null;
  const rule = update.$pull.characters.name;
  doc.characters = doc.characters.filter((c) => !matches(rule, c.name));
  return copy(doc);
};
culvertSchema.deleteOne = async ({ _id }) => {
  members = members.filter((m) => m._id !== _id);
};
culvertSchema.findOneAndUpdate = async ({ _id }, update) => {
  let doc = members.find((m) => m._id === _id);
  if (!doc) members.push((doc = { _id, characters: [] }));
  doc.characters.push(copy(update.$addToSet.characters));
};

exceptionSchema.find = (filter) => lean(exceptions.filter((e) => matches(filter.name, e.name)));
exceptionSchema.deleteMany = async (filter) => {
  exceptions = exceptions.filter((e) => !matches(filter.name, e.name));
};
exceptionSchema.findOneAndUpdate = (filter, doc) => {
  if (!exceptions.some((e) => e.name === filter.name && e.exception === filter.exception)) exceptions.push(copy(doc));
  return Promise.resolve();
};

actionLogSchema.create = async (entry) => {
  log.push({ _id: `log${++logId}`, ...copy(entry), timestamp: new Date(Date.now() + logId) });
};
actionLogSchema.find = (filter = {}) => {
  const rows = log
    .filter((e) => Object.entries(filter).every(([key, rule]) => matches(rule, e[key])))
    .sort((a, b) => b.timestamp - a.timestamp);
  const query = {
    sort: () => query,
    limit: (n) => ({ lean: async () => copy(rows.slice(0, n)) }),
    skip: (n) => ({ lean: async () => copy(rows.slice(n)) }),
    lean: async () => copy(rows),
  };
  return query;
};
actionLogSchema.deleteMany = async () => {};

// ⎯⎯ Calling the routes ⎯⎯ //

const ACTOR = "99999";
const handler = (method, routePath) =>
  [...router.stack, ...usersRouter.stack].find((layer) => layer.route?.path === routePath && layer.route.methods[method]).route
    .stack[0].handle;

const call = async (method, routePath, { params = {}, body = {}, query = {} } = {}) => {
  const res = { code: 200, body: null, status(c) { this.code = c; return this; }, json(b) { this.body = b; return this; } };
  await handler(method, routePath)({ params, body, query, headers: { "x-admin-user-id": ACTOR } }, res);
  return res;
};
const restore = (name) => call("post", "/admin/archived-characters/:name/restore", { params: { name } });
const archived = async () => (await call("get", "/admin/archived-characters")).body;
const character = (name) => members.flatMap((m) => m.characters.map((c) => ({ owner: m._id, ...c }))).find((c) => c.name === name);

const seed = () => {
  members = [
    {
      _id: "11111",
      characters: [
        { name: "Katie", memberSince: "Apr 28, 2023", scores: [{ date: "2026-11-11", score: 100 }, { date: "2026-11-18", score: 200 }] },
        { name: "Alt", memberSince: "May 01, 2024", scores: [{ date: "2026-11-18", score: 5 }] },
      ],
    },
  ];
  exceptions = [{ name: "Katie", exception: "Kat1e" }];
  log = [];
};

(async () => {
  seed();
  await call("delete", "/admin/characters/:userId/:name", { params: { userId: "11111", name: "katie" }, query: { username: "kt" } });
  const unlinkLine = log.find((e) => e.action === "Unlink Character");
  check("a panel unlink removes the character and its exceptions", !character("Katie") && character("Alt") && exceptions.length === 0);
  check(
    "and writes the same snapshot /character unlink does",
    unlinkLine?.snapshot?.ownerId === "11111" &&
      unlinkLine.snapshot.character.scores.length === 2 &&
      unlinkLine.snapshot.exceptions[0]?.exception === "Kat1e" &&
      unlinkLine.actorId === ACTOR
  );
  const listed = await archived();
  check("the Archived list returns it", listed.length === 1 && listed[0].name === "Katie" && listed[0].scoreCount === 2, JSON.stringify(listed));

  const first = await restore("Katie");
  const back = character("Katie");
  check("restore answers with the score count", first.code === 200 && first.body.scoreCount === 2, JSON.stringify(first.body));
  check("restore puts it back on its owner with its scores", back?.owner === "11111" && back.scores.length === 2);
  check("and its exceptions", exceptions.some((e) => e.name === "Katie" && e.exception === "Kat1e"));
  check("and logs who did it", log.some((e) => e.action === "Restore Character" && e.target === "Katie" && e.actorId === ACTOR));
  check("and it leaves the Archived list", (await archived()).length === 0);

  const again = await restore("Katie");
  check("restoring twice refuses the second time", again.code === 409 && /already linked/.test(again.body.error), JSON.stringify(again.body));

  const missing = await restore("Nobody");
  check("no restorable record refuses", missing.code === 404 && /No restorable record/.test(missing.body.error));
  const invalid = await restore("a.b");
  check("a name that isn't a character name refuses", invalid.code === 400);

  // The command's unlink is the same function, and the route restores what it wrote.
  seed();
  await unlinkCharacter({ ownerId: "11111", name: "Alt", actorId: "22222" });
  const taken = { _id: "33333", characters: [{ name: "alt", scores: [] }] };
  members.push(taken);
  const refused = await restore("Alt");
  check("a name linked again since refuses", refused.code === 409 && character("alt")?.owner === "33333" && !character("Alt"));
  members = members.filter((m) => m !== taken);
  const viaCommand = await restore("Alt");
  check("a /character unlink is restorable from the panel", viaCommand.code === 200 && character("Alt")?.owner === "11111");

  // Deleting the user with the batch route: every character goes through the unlink, so all come back,
  // even onto an owner whose roster entry is gone.
  seed();
  await call("delete", "/admin/characters/batch", {
    body: { userId: "11111", names: ["Katie"], deleteSource: true, username: "kt" },
  });
  check("unlink and delete user removes the member", members.length === 0);
  const both = (await archived()).map((row) => row.name).sort();
  check("both of their characters are archived", both.join() === "Alt,Katie", both.join());
  check("and the user delete is logged", log.some((e) => e.action === "Delete User" && e.target === "kt"));
  const katie = await restore("Katie");
  const alt = await restore("Alt");
  check(
    "each restores onto the owner, recreated",
    katie.code === 200 && alt.code === 200 && character("Katie")?.owner === "11111" && character("Alt")?.scores.length === 1
  );

  // Deleting the user from the Users tab: the same unlink for every character first, so all of them
  // are archived and restorable, then the user goes and the delete is logged. Their other records
  // (levels, birthdays) are not touched.
  seed();
  let userRecordTouched = false;
  for (const method of ["deleteOne", "deleteMany", "findByIdAndDelete", "updateOne", "findByIdAndUpdate"]) {
    userSchema[method] = async () => {
      userRecordTouched = true;
    };
  }
  const deleted = await call("delete", "/admin/users/:id", { params: { id: "11111" }, query: { username: "kt" } });
  check("the Users tab delete succeeds and removes the member", deleted.code === 200 && members.length === 0, JSON.stringify(deleted.body));
  const fromUsers = (await archived()).map((r) => r.name).sort();
  check("every character of theirs is archived", fromUsers.join() === "Alt,Katie", fromUsers.join());
  check("each with its snapshot, scores and exceptions", log.filter((e) => e.action === "Unlink Character" && e.snapshot?.ownerId === "11111").length === 2 &&
    log.find((e) => e.target === "Katie" && e.snapshot)?.snapshot.exceptions.length === 1);
  check("and the delete is logged as Delete User", log.some((e) => e.action === "Delete User" && e.target === "kt" && e.actorId === ACTOR));
  check("and the member's other records are left alone", !userRecordTouched);
  const backKatie = await restore("Katie");
  const backAlt = await restore("Alt");
  check(
    "both restore onto the recreated owner, scores and exceptions included",
    backKatie.code === 200 && backAlt.code === 200 && character("Katie")?.owner === "11111" && character("Katie").scores.length === 2 &&
      character("Alt")?.scores.length === 1 && exceptions.some((e) => e.name === "Katie")
  );

  // A snapshot that cannot be written stops the delete: nothing more is removed, and the call fails.
  seed();
  const createOnce = actionLogSchema.create;
  let writes = 0;
  actionLogSchema.create = async (entry) => {
    if (++writes === 2) throw new Error("log write failed");
    return createOnce(entry);
  };
  const stopped = await call("delete", "/admin/users/:id", { params: { id: "11111" }, query: { username: "kt" } });
  actionLogSchema.create = createOnce;
  check("a failed snapshot write answers with an error", stopped.code === 500 && /not deleted/.test(stopped.body?.error), JSON.stringify(stopped.body));
  check(
    "and removes nothing more: the second character and the member stay",
    members.length === 1 && !character("Katie") && character("Alt")?.scores.length === 1 && !log.some((e) => e.action === "Delete User"),
    JSON.stringify(members)
  );
  check("the character already unlinked is still restorable", (await archived()).some((r) => r.name === "Katie"));

  // Unlinked with scores, linked fresh to someone else, unlinked again empty: the row the Archived list
  // shows must be the one a restore puts back, owner and score count included.
  seed();
  await unlinkCharacter({ ownerId: "11111", name: "Katie", actorId: "22222" });
  members.push({ _id: "44444", characters: [{ name: "Katie", scores: [] }] });
  await unlinkCharacter({ ownerId: "44444", name: "Katie", actorId: "22222" });
  const row = (await archived()).find((r) => r.name === "Katie");
  const put = await restore("Katie");
  check(
    "the Archived row is the snapshot a restore puts back",
    put.code === 200 && row?.ownerId === put.body.ownerId && row?.scoreCount === put.body.scoreCount,
    `row ${row?.ownerId}/${row?.scoreCount}, restored ${put.body?.ownerId}/${put.body?.scoreCount}`
  );

  // The snapshot comes first: if it cannot be written, nothing is removed.
  seed();
  const realCreate = actionLogSchema.create;
  actionLogSchema.create = async () => {
    throw new Error("log write failed");
  };
  const threw = await unlinkCharacter({ ownerId: "11111", name: "Katie", actorId: "22222" }).then(
    () => false,
    () => true
  );
  actionLogSchema.create = realCreate;
  check("a failed snapshot write stops the unlink and removes nothing", threw && character("Katie")?.scores.length === 2);

  // The panel's log trim only ever looks at entries without a snapshot, so unlinks keep their 90 days.
  const { writeActionLog } = require("../src/api/shared.js");
  const realFind = actionLogSchema.find;
  let trimFilter = null;
  actionLogSchema.find = (filter) => {
    trimFilter = filter;
    return realFind(filter);
  };
  await writeActionLog({ headers: { "x-admin-user-id": "123456789012345678" } }, { action: "Edit Score", target: "Katie", category: "edit" });
  actionLogSchema.find = realFind;
  check("the log trim leaves entries with a snapshot alone", trimFilter && "snapshot" in trimFilter && trimFilter.snapshot === null, JSON.stringify(trimFilter));

  console.log(failures === 0 ? "\nall passed" : `\n${failures} failed`);
  process.exit(failures === 0 ? 0 : 1);
})();

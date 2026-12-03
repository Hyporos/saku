const path = require("node:path");
const dayjs = require("dayjs");
const utc = require("dayjs/plugin/utc");
const timezone = require("dayjs/plugin/timezone");
dayjs.extend(utc);
dayjs.extend(timezone);

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
// Decision 22: a birthday is announced at most once a year per member. Clearing it, or moving it to
// another month and back, keeps the "announced this year" mark. Drives the real /birthday command and
// the real announcer against an in-memory users table. No database or Discord.
//
// Run: node tests/birthdayOnce.js

// The calls /birthday and the announcer make on the users model, and nothing more.
const rows = new Map();
const pick = (doc) => (doc ? structuredClone(doc) : null);
const matches = (doc, filter) =>
  Object.entries(filter).every(([key, want]) => {
    if (want && typeof want === "object" && "$ne" in want) return doc[key] !== want.$ne;
    if (want && typeof want === "object" && "$in" in want) return want.$in.includes(doc[key]);
    return doc[key] === want;
  });
const apply = (doc, update) => {
  for (const [key, value] of Object.entries(update.$set ?? {})) doc[key] = value;
  for (const key of Object.keys(update.$unset ?? {})) delete doc[key];
  for (const key of Object.keys(update)) if (!key.startsWith("$")) throw new Error(`replace-style update of ${key}`);
};
const lean = (fn) => ({ lean: async () => fn() });
const users = {
  findById: (id) => lean(() => pick(rows.get(id))),
  find: (filter) => lean(() => [...rows.values()].filter((doc) => matches(doc, filter)).map(pick)),
  updateOne: async ({ _id }, update) => { if (rows.has(_id)) apply(rows.get(_id), update); },
  findOneAndUpdate: async ({ _id }, update, { upsert } = {}) => {
    if (!rows.has(_id) && upsert) rows.set(_id, { _id });
    if (rows.has(_id)) apply(rows.get(_id), update);
  },
  updateMany: async (filter, update) => { for (const doc of rows.values()) if (matches(doc, filter)) apply(doc, update); },
};
const { inject } = require("./fakeModel.js");
inject(path.join(__dirname, "../src/schemas/userSchema.js"), users);
inject(path.join(__dirname, "../src/schemas/culvertSchema.js"), {});

const birthday = require("../src/commands/utility/birthday.js");
const { announceBirthdays } = require("../src/scheduling/jobs.js");
const { BIRTHDAY_TZ } = require("../src/domain/birthdays.js");

let failed = 0;
const check = (name, ok, detail = "") => {
  console.log(`${ok ? "pass" : "FAIL"}  ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failed++;
};

const MEMBER = "888888888888888101";
const sent = [];
const client = {
  channels: {
    cache: { get: () => ({ guild: { members: { cache: { has: () => true } } }, send: async (p) => sent.push(p) }) },
  },
};
const run = async (sub, month = null) => {
  const replies = [];
  await birthday.execute({
    user: { id: MEMBER },
    options: { getSubcommand: () => sub, getInteger: () => month },
    deferReply: async () => {},
    editReply: async (p) => replies.push(p.content),
  });
  return replies[0] ?? "";
};

(async () => {
  const now = dayjs().tz(BIRTHDAY_TZ);
  const thisMonth = now.month() + 1;
  const otherMonth = (thisMonth % 12) + 1;
  const year = now.year();

  await run("set", thisMonth);
  await announceBirthdays(client);
  check("a birthday this month is announced", sent.length === 1 && rows.get(MEMBER).birthdayAnnouncedYear === year);

  await run("clear");
  check("clearing removes the month", rows.get(MEMBER).birthdayMonth === undefined);
  check("...and keeps the announced mark", rows.get(MEMBER).birthdayAnnouncedYear === year);
  const again = await run("set", thisMonth);
  await announceBirthdays(client);
  check("clear then set again is not announced twice", sent.length === 1);
  check("...and the reply says it was already wished", /already been wished this year/.test(again), again);

  await run("set", otherMonth);
  check("moving to another month keeps the mark", rows.get(MEMBER).birthdayAnnouncedYear === year);
  await run("set", thisMonth);
  await announceBirthdays(client);
  check("moving away and back is not announced twice", sent.length === 1);

  console.log(failed ? `\n${failed} FAILED` : "\nall passed");
  process.exit(failed ? 1 : 0);
})();

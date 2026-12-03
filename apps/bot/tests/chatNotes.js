const path = require("node:path");

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
// Saku's notes about members: only the asker's notes, only the ones that fit the message, never a
// private note in a public reply, and a note-writing answer that can't be trusted writes nothing.
// Mongo is an in-memory stand-in and the background model is a stub.
//
// Run: node tests/chatNotes.js

let notes = [];
let nextId = 1;
const matches = (doc, filter) =>
  Object.entries(filter).every(([field, want]) => {
    const have = doc[field];
    if (want && typeof want === "object" && !(want instanceof Date)) {
      if ("$ne" in want) return have !== want.$ne;
      if ("$in" in want) return want.$in.map(String).includes(String(have));
    }
    return have === want;
  });
const fakeNotes = {
  find: (filter) => ({ lean: async () => notes.filter((n) => matches(n, filter)).map((n) => ({ ...n })) }),
  insertMany: async (docs) => {
    for (const d of docs) notes.push({ _id: `n${nextId++}`, ...d });
  },
  updateMany: async (filter, update) => {
    for (const n of notes.filter((x) => matches(x, filter))) Object.assign(n, update.$set);
  },
  deleteMany: async (filter) => {
    notes = notes.filter((n) => !matches(n, filter));
  },
};
const notePath = require.resolve(path.join(__dirname, "../src/schemas/noteSchema.js"));
require.cache[notePath] = { id: notePath, filename: notePath, loaded: true, exports: fakeNotes };

let reply = null;
let requests = 0;
const background = require("../src/features/chat/background.js");
background.backgroundMessage = async () => {
  requests++;
  return reply === null ? null : { content: [{ type: "text", text: reply }] };
};

const { pickNotes, searchNotes, notesBlock, writeNotes, isFaded } = require("../src/features/chat/notes.js");

let failed = 0;
const check = (name, ok, detail = "") => {
  if (!ok) failed++;
  console.log(`${ok ? "pass" : "FAIL"}  ${name}${detail ? ` — ${detail}` : ""}`);
};

const ASKER = "900000000000000301";
const OTHER = "900000000000000302";
const DAY = 24 * 60 * 60 * 1000;
const ago = (days) => new Date(Date.now() - days * DAY);
const note = (fields) => ({ _id: `n${nextId++}`, userId: ASKER, topic: "", keywords: [], kind: "likes", private: false, createdAt: ago(1), confirmedAt: ago(1), touchedAt: ago(1), ...fields });
const texts = (list) => list.map((n) => n.text);

(async () => {
  notes = [
    note({ text: "Wants to cap a Hero this year", topic: "hero", keywords: ["hero", "class"], kind: "plans" }),
    note({ text: "Into cats", topic: "pets", keywords: ["cats"] }),
  ];
  let picked = await pickNotes(ASKER, "best hero bosses?", { isPrivate: false });
  check("picks only matching notes", texts(picked.relevant).join() === "Wants to cap a Hero this year", JSON.stringify(texts(picked.relevant)));

  notes.push(note({ userId: OTHER, text: "Plays a Hero too", topic: "hero", keywords: ["hero"] }));
  picked = await pickNotes(ASKER, "best hero bosses?", { isPrivate: false });
  check("picks only the asker's notes", !texts([...picked.card, ...picked.relevant]).includes("Plays a Hero too"));

  notes.push(note({ text: "Keeping their Hero main secret from the guild", topic: "hero", keywords: ["hero"], private: true }));
  picked = await pickNotes(ASKER, "hero tips", { isPrivate: false });
  check("public turn never sees private notes", !texts(picked.relevant).some((t) => t.includes("secret")));
  picked = await pickNotes(ASKER, "hero tips", { isPrivate: true });
  check("private turn sees its private notes", texts(picked.relevant).some((t) => t.includes("secret")));
  const publicSearch = await searchNotes(ASKER, "hero", { isPrivate: false });
  check("search never returns private notes on a public turn", !texts(publicSearch).some((t) => t.includes("secret")));

  notes = [
    note({ text: "Mains a Bishop", kind: "play", keywords: ["bishop"], confirmedAt: ago(2) }),
    note({ text: "Goes by Kit", kind: "who", keywords: ["kit"], confirmedAt: ago(5) }),
    note({ text: "Into cats", keywords: ["cats"] }),
  ];
  picked = await pickNotes(ASKER, "hello", { isPrivate: false });
  check("card holds who and play notes", texts(picked.card).join() === "Mains a Bishop,Goes by Kit" && picked.relevant.length === 0, JSON.stringify(texts(picked.card)));

  notes = [note({ text: "Running the Lotus event in March", topic: "lotus", keywords: ["lotus", "event"], kind: "events", confirmedAt: ago(100) })];
  check("an old events note is faded", isFaded(notes[0], new Date()));
  picked = await pickNotes(ASKER, "how did lotus go", { isPrivate: false });
  const found = await searchNotes(ASKER, "lotus", { isPrivate: false });
  check("faded notes not picked but searchable", picked.relevant.length === 0 && found.length === 1);

  notes = [
    note({ text: "Wants to be called bro", kind: "style", keywords: ["bro"], confirmedAt: ago(30) }),
    note({ text: "Wants short answers", kind: "style", keywords: ["short"], confirmedAt: ago(200) }),
    note({ text: "Into cats", keywords: ["cats"] }),
  ];
  picked = await pickNotes(ASKER, "what week is it", { isPrivate: false });
  check("style notes ride along with every message", texts(picked.style).join() === "Wants to be called bro,Wants short answers" && picked.relevant.length === 0, JSON.stringify(texts(picked.style ?? [])));
  const styled = notesBlock(picked);
  check("notesBlock puts how they like to be talked to first", /HOW THEY LIKE TO BE TALKED TO[^\n]*Wants to be called bro/.test(styled), styled);

  check("notesBlock is empty with no notes", notesBlock({ card: [], relevant: [] }) === "");
  const block = notesBlock({ card: [note({ text: "Mains a Bishop", kind: "play" })], relevant: [note({ text: "Into cats" })] });
  check("notesBlock lists the card and the notes", block.includes("Mains a Bishop") && block.includes("Into cats") && /only if it fits/.test(block), block);

  // ⎯⎯ Writing ⎯⎯ //

  notes = [];
  reply = '{"add":[{"text":"Wants to be called bro","topic":"name","keywords":["bro","call"],"kind":"style"}],"confirm":[],"drop":[]}';
  await writeNotes({ userId: ASKER, userText: "call me bro from now on", replyText: "ok bro", isPrivate: false });
  check("a style note is kept", notes.length === 1 && notes[0].kind === "style");

  notes = [];
  requests = 0;
  reply = '{"add":[{"text":"x","topic":"x","keywords":["x"],"kind":"likes"}],"confirm":[],"drop":[]}';
  await writeNotes({ userId: ASKER, userText: "lol ok", replyText: "haha", isPrivate: false });
  check("short turn makes no request", requests === 0 && notes.length === 0);
  await writeNotes({ userId: ASKER, userText: "i like cats", replyText: "same", isPrivate: false });
  check("a three word fact is still read", requests === 1, String(requests));
  notes = [];

  reply = '{"add":[{"text":"Mains a Hero","topic":"hero","keywords":["hero","main"],"kind":"play"}],"confirm":[],"drop":[]}';
  await writeNotes({ userId: ASKER, userText: "i just started maining a hero this week", replyText: "nice pick", isPrivate: false });
  check("adds a note", notes.length === 1 && notes[0].text === "Mains a Hero" && notes[0].private === false && notes[0].userId === ASKER, JSON.stringify(notes));

  notes = [];
  await writeNotes({ userId: ASKER, userText: "i just started maining a hero this week", replyText: "nice pick", isPrivate: true });
  check("private turn writes private notes", notes.length === 1 && notes[0].private === true);

  notes = [note({ text: "Mains a Hero", topic: "hero", keywords: ["hero", "main"], kind: "play" })];
  reply = '{"add":[{"text":"Switched their main to Bishop","topic":"main","keywords":["bishop","main"],"kind":"play"}],"confirm":[],"drop":[1]}';
  await writeNotes({ userId: ASKER, userText: "dropped my hero main, bishop now", replyText: "big change", isPrivate: false });
  check("contradiction replaces", texts(notes).join() === "Switched their main to Bishop", JSON.stringify(texts(notes)));

  const snapshot = () => JSON.stringify(notes.map(({ touchedAt, ...rest }) => rest));
  const before = snapshot();
  for (const bad of ["not json at all", '{"add": "nope"}', "", "I can't help with that."]) {
    reply = bad;
    await writeNotes({ userId: ASKER, userText: "dropped my hero main, bishop now", replyText: "big change", isPrivate: false });
  }
  check("bad json writes nothing", snapshot() === before);
  reply = null;
  await writeNotes({ userId: ASKER, userText: "dropped my hero main, bishop now", replyText: "big change", isPrivate: false });
  check("a skipped request writes nothing", snapshot() === before);

  notes = [note({ text: "Into cats", keywords: ["cats"] }), note({ text: "Into dogs", keywords: ["dogs"] })];
  reply = '{"add":[],"confirm":[9],"drop":[7]}';
  await writeNotes({ userId: ASKER, userText: "my cats and dogs are fighting again", replyText: "oh no", isPrivate: false });
  check("unknown ids ignored", notes.length === 2);

  notes = [note({ text: "Into cats", keywords: ["cats"], confirmedAt: ago(40) })];
  reply = '{"add":[],"confirm":[1],"drop":[]}';
  await writeNotes({ userId: ASKER, userText: "my cats knocked my keyboard off again", replyText: "classic", isPrivate: false });
  check("confirm moves confirmedAt forward", Date.now() - notes[0].confirmedAt < DAY);

  notes = [note({ text: "Keeps a secret", keywords: ["secret"], private: true }), note({ text: "Into cats", keywords: ["cats"] })];
  reply = '{"add":[],"confirm":[],"drop":[1,2]}';
  await writeNotes({ userId: ASKER, userText: "my cats have a secret plan now", replyText: "ok", isPrivate: false });
  check("a public turn cannot drop a private note", texts(notes).join() === "Keeps a secret", JSON.stringify(texts(notes)));

  // ⎯⎯ The backup search tools ⎯⎯ //

  const { buildTools } = require("../src/features/chat/tools.js");
  const { makeContext, runTool } = require("../src/features/chat/roster.js");
  const { CHANNELS } = require("../src/config/ids.js");
  const names = (tools) => tools.map((t) => t.name);
  check("recallNotes always offered", names(buildTools(false, false, "hi")).includes("recallNotes") && names(buildTools(true, true, "hi")).includes("recallNotes"));
  check("searchChannel only in Saku's channel", !names(buildTools(false, false, "hi")).includes("searchChannel") && names(buildTools(false, false, "hi", { inSakuChannel: true })).includes("searchChannel"));

  notes = [
    note({ text: "Keeping their lotus clear a secret", keywords: ["lotus"], private: true }),
    note({ text: "Cleared lotus last spring", keywords: ["lotus"], kind: "events", confirmedAt: ago(200) }),
  ];
  const weeks = { reset: "2026-12-02", lastReset: "2026-11-25" };
  const publicCtx = makeContext(ASKER, false, null, weeks, [], { isPrivate: false });
  const publicRecall = await runTool("recallNotes", { query: "lotus" }, publicCtx);
  check("recallNotes respects privacy", publicRecall.notes.length === 1 && publicRecall.notes[0].text === "Cleared lotus last spring", JSON.stringify(publicRecall));
  check("recallNotes gives the date it was last confirmed", /^\d{4}-\d{2}-\d{2}$/.test(publicRecall.notes[0].confirmed));
  const privateRecall = await runTool("recallNotes", { query: "lotus" }, makeContext(ASKER, false, null, weeks, [], { isPrivate: true }));
  check("recallNotes in private sees private notes", privateRecall.notes.length === 2);
  const otherRecall = await runTool("recallNotes", { query: "lotus" }, makeContext(OTHER, false, null, weeks, [], { isPrivate: true }));
  check("recallNotes never reads another member's notes", otherRecall.notes.length === 0);
  const elsewhere = await runTool("searchChannel", { query: "lotus" }, makeContext(ASKER, false, null, weeks, [], { channel: { id: "123" } }));
  check("searchChannel outside Saku's channel finds nothing", Array.isArray(elsewhere.matches) && elsewhere.matches.length === 0 && CHANNELS.SAKU_YAPS !== "123");

  console.log(failed ? `${failed} failed` : "all passed");
  process.exit(failed ? 1 : 0);
})();

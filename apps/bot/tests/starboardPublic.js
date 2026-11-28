const path = require("node:path");
const { fakeModel, inject } = require("./fakeModel.js");

// Injected before the starboard loads, so this runs with no database.
const rows = inject(path.join(__dirname, "../src/schemas/starboardSchema.js"), fakeModel()).rows;
const { syncStarboard, trackEdit, isPublicChannel, STAR_EMOJI_ID, STARBOARD_CHANNEL_ID } = require("../src/domain/starboard.js");

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
// Decision 15: the board copies only from channels everyone can see, and an edit to the original
// refreshes both the post and the stored copy /starboard random shows. No database or network.
//
// Run: node tests/starboardPublic.js

let failed = 0;
const check = (name, ok, detail = "") => {
  console.log(`${ok ? "pass" : "FAIL"}  ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failed++;
};

const EVERYONE = { id: "everyone" };
const guildRoles = { roles: { everyone: EVERYONE } };
const textChannel = (everyoneSees) => ({
  isThread: () => false,
  guild: guildRoles,
  permissionsFor: (role) => ({ has: (flag) => role === EVERYONE && flag === "ViewChannel" && everyoneSees }),
});
const thread = (parent, type = 11) => ({ isThread: () => true, type, parent, guild: guildRoles });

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

let nextMessage = 1;
function stubMessage(channel, board, stars, content = "a starred message") {
  const reactors = Array.from({ length: stars }, (_, i) => ({ id: `u${i}`, bot: false }));
  const star = {
    emoji: { id: STAR_EMOJI_ID },
    users: { fetch: async () => ({ size: reactors.length, values: () => reactors.values(), lastKey: () => reactors.at(-1)?.id }) },
  };
  return {
    id: `99000000000000${String(nextMessage++).padStart(4, "0")}`,
    content,
    channel,
    channelId: "111111111111111112",
    guildId: "719788426022617138",
    createdAt: new Date("2026-07-01T12:00:00Z"),
    author: { id: "222222222222222223", username: "starred", displayName: "Starred", displayAvatarURL: () => "https://example.invalid/a.png" },
    member: { displayName: "Starred" },
    attachments: new Map(),
    reactions: { cache: { values: () => [star].values() } },
    guild: { channels: { cache: { get: (id) => (id === STARBOARD_CHANNEL_ID ? board : undefined) } } },
  };
}

(async () => {
  check("a channel @everyone can view is public", isPublicChannel(textChannel(true)));
  check("a channel @everyone can't view is not", !isPublicChannel(textChannel(false)));
  check("a public thread takes its parent's answer (public)", isPublicChannel(thread(textChannel(true))));
  check("a public thread takes its parent's answer (private)", !isPublicChannel(thread(textChannel(false))));
  check("a private thread is never public", !isPublicChannel(thread(textChannel(true), 12)));
  check("no channel at all is not public", !isPublicChannel(null));

  const board = stubBoard();
  const hidden = stubMessage(textChannel(false), board, 12);
  await syncStarboard(hidden);
  check("a starred message in a private channel is not copied", board.sent.length === 0 && !rows.has(hidden.id));

  const open = stubMessage(textChannel(true), board, 12);
  await syncStarboard(open);
  check("a starred message in a public channel is copied", board.sent.length === 1 && rows.has(open.id));

  // A copy from before the rule, from a channel that is not public: kept, and still follows its stars.
  const old = stubMessage(textChannel(false), board, 15);
  board.posts.set("oldpost", { id: "oldpost", edit: async (p) => board.edits.push({ id: "oldpost", ...p }) });
  rows.set(old.id, { _id: old.id, starboardId: "oldpost", channelId: old.channelId, count: 12, content: "a starred message", attachments: [] });
  await syncStarboard(old);
  check("an older copy from a private channel is left on the board", rows.has(old.id));
  check("...and its count still follows the stars", rows.get(old.id).count === 15 && board.edits.some((e) => e.id === "oldpost"));

  // An edit refreshes the post and the stored copy.
  open.content = "the author changed this";
  const editsBefore = board.edits.length;
  await trackEdit(open);
  check("an edit refreshes the board post", board.edits.length === editsBefore + 1 && /the author changed this/.test(board.edits.at(-1).embeds[0].data.description));
  check("...and the stored copy /starboard random shows", rows.get(open.id).content === "the author changed this");
  check("...and marks it as edited", Boolean(rows.get(open.id).editedAt));

  const editsAfter = board.edits.length;
  await trackEdit(open);
  check("the same text again is not counted as an edit", board.edits.length === editsAfter);

  // A link that only got a fresh signature is the same file, not an edit.
  const pic = (sig) => new Map([["a1", { url: `https://cdn.discordapp.com/attachments/1/2/pic.png?ex=${sig}`, name: "pic.png", contentType: "image/png" }]]);
  open.attachments = pic("aaa");
  await trackEdit(open);
  const editsWithPic = board.edits.length;
  open.attachments = pic("bbb");
  await trackEdit(open);
  check("a re-signed attachment link is not counted as an edit", board.edits.length === editsWithPic);
  open.attachments = new Map();
  await trackEdit(open);
  check("removing the attachment is an edit, and the stored copy drops it", board.edits.length === editsWithPic + 1 && rows.get(open.id).attachments.length === 0);

  console.log(failed ? `\n${failed} FAILED` : "\nall passed");
  process.exit(failed ? 1 : 0);
})();

# Bot conventions

Last updated: 2026-12-03

How a Saku command, its `/help` entry, a schema and a scheduled job are written. Paths are under `apps/bot/src/`. The layout and why it is that way: [ARCHITECTURE.md](../apps/bot/ARCHITECTURE.md).

## Writing a command

Every command file exports:

```js
module.exports = {
  tier: "bee",                                   // optional: ARCHITECTURE.md, Command access tiers
  data: new SlashCommandBuilder().setName(...).setDescription(...),
  async execute(interaction) { ... },
  async autocomplete(interaction) { ... },       // optional
};
```

- Anything that hits the database, Nexon or a model calls `await interaction.deferReply()` first,
  then `interaction.editReply()`. Instant answers use `interaction.reply()`.
- Errors start `Error - ` and are only the caller's to see: every error reply goes through `replyError` (`lib/replies.js`), never a plain `reply` or `editReply` with an error, and `tests/errorReplies.js` fails when one does ([decision 53](decisions/51-on.md#53-errors-are-only-you-a-week-is-written-nov-25-and-sakus-own-emoji-replace-phone-emoji-2026-12-02)).
- A command that throws is caught in `events/interactionCreate.js`, logged, and answered with a plain
  "Something went wrong" reply so the member never sees "Saku is thinking..." forever. A command that
  can outlive its interaction (Discord error `10062`, unknown interaction) swallows that code and
  re-throws anything else.
- Event handlers in `events/` export `{ name: Events.SomeEvent, async execute(...args) }` and are
  loaded by `index.js` on their own.

## `/help` matches every command

Nothing fails when `/help` drifts: no error, no failing test, members just read the wrong thing. So
**a change to a command is not finished until `/help` matches it.** Read `apps/bot/src/commands/utility/help.js` as
part of the change, not after it.

| Change | What `/help` needs |
|---|---|
| New command or subcommand | A new entry in `COMMANDS` |
| Renamed command | The `name` field, in the spaced subcommand form (`"character rename"`) |
| Added, removed or renamed an option | The `params` string (`"None"` when there are none) |
| Behaviour changed | The `desc` string: the one most often missed |
| Deleted command | Its entry removed |
| Access tier changed | The `bee` / `owner` flag |

- `desc` says what the command **does now**, including what the options don't show: confirmation
  prompts, what is validated and rejected, what else is written or cleaned up, any time limit. If a
  command quietly touches another collection, say so.
- `COMMANDS` is the one source: the category dropdown, command dropdown, detail view and autocomplete
  all come from it. Add one object, no switches or embed fields:

  ```js
  { name: "foo", cat: "Culvert", bee: true /* omit if public */, desc: "...", params: "`[arg]` - ..." }
  ```
- `cat` is one of `CATEGORIES` in `help.js`. The command dropdown is per category and a select menu
  holds 25, so each category stays under 25 entries.
- Public is the default; `bee: true` hides an entry from members, `owner: true` from everyone but the
  owner. Bee entries show the cherry blossom in the dropdown and "Bee only" in detail; owner entries the
  `sakuCop` emoji and "Owner only". The owner gets "View as Member / Bee / Owner" buttons to preview
  each tier.
- Subcommands are their own entries with a spaced name (`"user level"`).
- Bee and owner commands also start their `setDescription()` text with `[BEE]` / `[OWNER]`, on every
  subcommand too (Discord doesn't show the parent's). Discord caps a description at 100 characters,
  prefix included.

## How a reply is written

Saku's replies read the same everywhere ([decision 43](decisions/34-on.md#43-small-inconsistent-details-are-fixed-to-match-missing-states-are-built-to-match-and-only-what-changes-the-whole-look-is-asked-2026-12-01)). The colours and footer icon of every embed come from `config/brand.js`: `ACCENT` (Saku pink, every message members see and the numbers on the pictures), `SUCCESS`, `DANGER` and `LAVENDER` (the staff log and problems) and `SAKU_ICON`. They are the panel's own colours, copied into `PANEL_COLORS` because the bot deploys alone; `tests/brand.js` fails when a value no longer matches the panel's token of the same name (`apps/webapp/tailwind.config.js`), so change both together ([decision 52](decisions/51-on.md#52-saku-in-discord-members-see-pink-the-staff-log-uses-the-panels-colours-and-the-pictures-match-the-panel-2026-12-02)). the paging row of every board is `createPaginationRow` and `nextPage` in `lib/pagination.js` (first and last grey, previous and next blurple, an optional `N/M` button in the middle; a board whose panel has expired greys its buttons out in place, never removes them).

- **An error line** starts `Error - `, a capital letter, says what failed or what to do, and has no full stop. It is always only-you, through `replyError`: an unanswered interaction gets an ephemeral reply; an only-you reply is edited into the error; a public placeholder or loading line is deleted first and the error follows up only-you, because Discord cannot turn a public reply into an only-you one; a button, menu or form leaves its panel alone and follows up only-you. Panels stay public. A panel's own note, such as an empty line or "needs at least 2 scores", stays inside the panel because it is the panel's state, not an error reply (the test skips a panel's `note:`). `Error - Enter a page number between 1 and ${maxPage}` (`commands/user/user.js`); `Error - Couldn't draw the graph. Try again in a moment` (`domain/culvert/chart.js`).
- **A success line** says what is now true, with the changed values in bold, and has no exclamation mark. `Removed your birthday` (`commands/utility/birthday.js`); `Sent the message in ${channel}` (`commands/utility/say.js`); `Submitted every score for the week of **date**` or `Submitted **a/b** scores for the week of **date**` (`commands/culvert/finalize.js`). A line followed by another sentence keeps its full stop ("Set your birthday to **May**. ...").
- **A loading line** is the action and one `…` character, with a percentage only where progress is known: `Preparing to analyze image…` and `Submitting scores…` (`commands/culvert/scan.js`).
- **An empty line** is small text (`-# `), says what is missing in plain words, has no `Error - `, and replaces the empty list or picture: `-# Nobody has earned EXP yet.` (`commands/user/user.js`); `-# Nobody is under the rate.` (`commands/culvert/wos.js`); `-# Nothing has made the starboard yet.` (`commands/fun/starboard.js`). A board with an empty list drops the list section when its podium line already says so.
- **A ranked list** has one row shape: the top three with medals and a bold name, then `` `#N` `` in code font, the name (the server nickname, not `user#tag`), the count in bold, and the caller's own row marked with the custom star after the name: `` `#${e.rank}` `` then the name and `fmtScore(e)` (`commands/culvert/culvert.js`). `/wos` uses `#N` and bold counts without medals, since a medal beside the lowest participation would read as a prize.

- **A week** is written the way people say it, "Nov 25", with the year only when it is not this year ("Dec 31, 2025"), through `formatWeek` in `domain/culvert/utils.js`, in every reply, card, graph axis and job; `tests/weekLabel.js` covers it. A week option people type stays `YYYY-MM-DD`, and stored text (action log entries, backup file names) keeps that form.
- **Pictures** (`canvas/`): the level card and leaderboard picture are one rounded card in the panel colour (`PANEL_COLORS.panel`) with no coloured edges, in Karla (`assets/fonts/Karla-Regular.ttf`, registered once in `canvas/canvasUtils.js`, the same font as the panel). Leaderboard rows are split by thin lines; the top three keep a soft gold, silver and bronze wash that follows rank, not row position, and the caller's own row has a pink glow in the same box. Numbers are pink on both pictures. The culvert graph picture and `/culvert profile` are as built.
- **The staff log** uses the panel's colours: a member joined is `SUCCESS`, left is `DANGER`, a nickname changed is `LAVENDER`; the wall of shame uses `DANGER`. Members see `ACCENT`.
- **Emoji:** Saku's own images only, never a phone emoji: the arrows (`UPTREND`, `DOWNTREND`), `NAV` chevrons, the star, the cherry blossom (`SAKU`) and the owner image in `config/ids.js` `EMOJIS`. The cherry blossom is the bee tag in `/help` and ends the chat limit lines. The bee tag in `/help`'s command list sits in the option's emoji field so the tags line up in their own column. **Not yet Saku's own** (waiting on Brian's images, [Reminders](reminders.md#reminders)): the flat grey "no change" mark in `/weekly`, the trophy in `/culvert gpq` and the warning sign on "Offline Channels".

## Schemas (`src/schemas/`)

One Mongoose model per collection. `_id` is the member's Discord id (a `String`) where the collection
is per member; sub-documents (`characters`, `scores`) set `_id: false`; schemas pass
`{ versionKey: false }`; each file ends `module.exports = models[name] || model(name, schema)`.

| Schema | Key fields |
|---|---|
| `weekSchema` | `week` (the Wednesday, ISO), `finalized`, `scores: [{ name, score }]`, `submitted`, `total` |
| `culvertSchema` | `_id` (Discord id), `characters: [{ name, memberSince, graphColor, scores: [{ date, score }] }]` |
| `exceptionSchema` | `name` (the right name), `exception` (what OCR misreads it as) |
| `actionLogSchema` | `action`, `target`, `details`, `category`, `actorId`, `timestamp` (expires after 90 days) |

What each collection holds about people and how long: [privacy.md](privacy.md).

## Scheduled jobs (`src/scheduling/`)

- Jobs are rows in the `JOB_DEFINITIONS` table in `scheduling/registry.js`, not created ad hoc.
  Repeating times for one job come from a helper (`culvertReminder`), not written out per firing.
- `createScheduledJob(client, channelId, cronExpression, messageFn, timeZone)` in `scheduling/health.js` wraps
  `CronJob`; cron expressions have five fields.
- Every job in the registry runs in its own zone: `SCHEDULE_TZ` (America/Toronto) unless the definition sets `timeZone`.
  `baseHour`, `baseMinute` and `days` are the wall-clock time and days in that zone, summer and winter alike, whatever zone
  the host is in. Monster Park and the weekly checklist are set to `RESET_TZ` (UTC) so they land on the game's reset all
  year (Brian, 2026-11-28). cron handles daylight saving; there is no switch. The panel's next run comes from cron itself
  (`computeNextRun`), and `GET /admin/scheduled-tasks` gives each task its own `timeZone` beside the top-level one. The birthday and anniversary jobs in
  `scheduling/jobs.js` keep their own zones (Pacific and UTC), since the dates they check are worked out there.

## Writing culvert scores

Every path that sets, edits, moves or deletes a character's score for a week (`/scan`, the panel's scanner, `/culvert gpq`, `/character correct`,
the scores API) goes through `domain/culvert/scores.js`; finalizing goes through `domain/culvert/finalize.js` and linking, renaming, unlinking or restoring through
`domain/culvert/roster.js` (the panel's unlinks and Archived restore included, so each unlink leaves the snapshot a restore reads, written before anything is removed and kept for its 90 days whatever the log trim does). Don't write `characters.scores` from a new place: add to those files so a week keeps one score per character.
The week-score dedupe script (`apps/bot/scripts/dedupeWeekScores.js`) cleans what older writes left.
Deleting a user from the panel's Users tab unlinks each of their characters through the same `unlinkCharacter` first, so every one is
restorable from Archived; a snapshot that cannot be written stops the delete. Only the roster entry goes, not levels or birthdays.

A finalized week's saved copy (its scores, total and submitted, which `/weekly`, the rankings' week views and the guild median read)
is kept true by those same writers (decision 18): each write also changes that character's entry in the copy, taking the score the roster holds at that moment, so two writers at once can't leave the copy on the older value, and an open week has no
copy to touch. A delete leaves the total alone, so the character reads as missed; a new score for someone who joined after the week
adds them to the total. Nobody who left is dropped (decision 5). The score is written first and the copy second: if the copy write
fails, the score stays saved, the action log line says "Finalized week ... NOT updated", and saving the same score again brings it in
step. Every action log line for a change that reached a finalized week says so; `/scan`, the scanner and `/culvert gpq`, which log no score
lines of their own, write an "Edit Finalized Week" line then. A rename already follows into the copies (`renameCharacter`); an unlink
leaves them alone, so past totals don't shrink.

Finalizing a week from the panel first writes the whole roster to `apps/bot/backups/` on the bot host (`writeRosterDump` in
`domain/culvert/finalize.js`). After each write only the newest ten roster dumps are kept, judged by the time in each file's name;
other files in that folder are never touched (decision 26). `/finalize` in Discord sends its copy with the reply instead.

## Nexon's rankings

Every lookup against Nexon's rankings (`/culvert profile`, `/character`, the public rankings route, the panel's character create and Saku's
class and level lookup) goes through `lookupRankings` in `domain/culvert/utils.js` (decision 31). It sends one request at a time,
spaced apart, and refuses at once with a "busy" error when the queue is long (the public route answers 503 then). Each request also
has a hard time limit of its own (its `timeout`), so a reply that trickles in slowly cannot hold the queue; running past it gives the same
"busy" answer. A found row is
reused for a few hours and a miss for a few minutes; a failed request is never kept. Saku's own class and level store
(`domain/culvert/characterMeta.js`, kept in Mongo) sits on top of it unchanged. Don't call the rankings address from anywhere else.

## Chat, the starboard and `/say`

- **Chat limits** (`features/chat/limits.js`, numbers in `config/chat.js`, decision 10): a daily turn cap per member, a daily spend ceiling that pauses chat until the usage day turns over and tells the owner once, and one turn at a time per member. The owner is exempt from the cap and the pause. `/chat` defers its private reply before these checks, which can wait on the database, and the owner's pause DM is never waited on. Both reactions (the question mark, the card) answer only members, once per message and kind, and stay silent when there is nothing to show.
- **`/chat` is logged** (decision 58): after each answer, `commands/fun/chat.js` posts the question, Saku's answer and a link to the image, if any, as an `ACCENT` embed to the staff log (`CHANNELS.MEMBER_LOG`) with the member's name, id, channel and time. The first `/chat` asks Confirm or Cancel on the deferred reply, after the chat limits let the turn through; Confirm sets `chatLogAcknowledged` on the member's `user` row so they are asked once. Cancel, or no answer in 60 seconds, asks the model nothing, logs nothing and releases the turn, so it does not count toward the daily cap. @mentions are public and are not logged.
- **Private turns** (decision 9): turns from private `/chat`, and any a bee-only tool answered, are stored marked private and never feed a public reply or the facts kept for public use. Memory stored before the mark existed is cleared once with `apps/bot/scripts/clearOldChatMemory.js` (a dry run unless `--apply`; `--before` is when the mark went live): only a member's memory not written to since then can be shown to be older, so only that is cleared. The channel log travels inside the member's own turn, fenced, never in the system prompt, and so does the message they replied to, in its own fence (decision 17).
- **Saku's memory** (decision 61): the last 30 turns with a member, plus short notes about them (`features/chat/notes.js`) written after each reply by the background model. A reply gets a "who they are" card, how they like to be talked to, and the notes that match its words, never the rest; private turns write private notes for that member's private `/chat` only, and a mention outside Saku's channel (bees and the owner) is stored as a private turn. In Saku's own channel it also gets a running summary of the channel (`features/chat/channelMemory.js`), fenced in the turn. `recallNotes` and, in Saku's channel, `searchChannel` let Saku look further back itself. Background requests run on Haiku, stop at the daily ceiling and when the credits are out, and show on the 💳 card. The old summaries are turned into notes once with `apps/bot/scripts/summariesToNotes.js` (`pnpm summaries-to-notes`, a dry run unless `--apply`).
- **The starboard** (`domain/starboard.js`, decision 15) copies only from channels `@everyone` can view; a thread takes its parent's answer and a private thread never counts. Editing the original refreshes the board post and the stored copy `/starboard random` reads.
- **What Saku can look at:** up to 3 images a turn, from `/chat`'s image option or, on an @mention, the message's attachments, its stickers, the picture Discord shows for a pasted image link, gif or bot embed, and the images in the message it replies to ("@Saku what is this" on someone's screenshot). Pictures are fetched from Discord's own hosts only, typed from their bytes, and a screenshot bigger than the model reads is asked of Discord's image proxy already shrunk (`features/chat/context.js`, `imagesIn` and `collectImages`). Article link previews are left out.
- **`/say`** (decision 16) posts only where the bee could post themselves (they must see the channel and be allowed to send there, in threads too). Users ping; a role pings only when it is mentionable; `@everyone` and `@here` never do.

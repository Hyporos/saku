# Bot conventions

Last updated: 2026-11-28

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
- Errors meant for the user start `Error - ` and are ephemeral where only the caller needs to see them.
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
  owner. Bee entries show the bee emoji in the dropdown and "Bee only" in detail; owner entries the
  `sakuCop` emoji and "Owner only". The owner gets "View as Member / Bee / Owner" buttons to preview
  each tier.
- Subcommands are their own entries with a spaced name (`"user level"`).
- Bee and owner commands also start their `setDescription()` text with `[BEE]` / `[OWNER]`, on every
  subcommand too (Discord doesn't show the parent's). Discord caps a description at 100 characters,
  prefix included.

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
- Every job in the
  registry runs in `SCHEDULE_TZ` (America/Toronto), so `baseHour` and `baseMinute` are the Toronto wall-clock time
  it fires at, summer and winter alike, whatever zone the host is in. cron handles daylight saving; there is no
  switch. The panel's next run comes from cron itself (`computeNextRun`). The birthday and anniversary jobs in
  `scheduling/jobs.js` keep their own zones (Pacific and UTC), since the dates they check are worked out there.

## Writing culvert scores

Every path that sets a character's score for a week (`/scan`, the panel's scanner, `/gpq`, `/character correct`, the scores API) goes
through `domain/culvert/scores.js`; finalizing goes through `domain/culvert/finalize.js` and linking or renaming through
`domain/culvert/roster.js`. Don't write `characters.scores` from a new place: add to those files so a week keeps one score per character.
The week-score dedupe script (`apps/bot/scripts/dedupeWeekScores.js`) cleans what older writes left.

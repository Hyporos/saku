# Saku bot — architecture

Last updated: 2026-12-03

How the bot is laid out, why, and the rules that keep it that way. Read this before moving a file or
adding a folder. `AGENTS.md` at the repo root holds the rules for the whole repo and points here for
the bot's; this file explains the reasoning behind them.

---

## Layout

```
src/
  index.js            entry point: client, express, cron bootstrap, command/event loaders
  hosting.js          where the API listens, and the webapp served from this process (SERVE_WEBAPP)
  deploy-commands.js  one-off slash command registration

  commands/<cat>/     one file per TOP-LEVEL command (culvert, event, fun, user, utility)
  events/             discord.js event handlers, auto-loaded
  schemas/            mongoose models, one per collection
  config/             ids.js (roles, channels, emojis), brand.js (the panel's colours Saku uses, and the footer icon), levels.js, chat.js (chat's daily limits)

  domain/               business logic with NO discord.js types
    culvert/utils.js    reset dates, name matching/normalizing, the rankings URLs and the one rankings lookup (throttled, cached, each request under a hard time limit)
    culvert/chart.js    score index, percentiles, QuickChart URLs
    culvert/scanMatch.js turning a name read off a screenshot into a linked character
    culvert/scores.js   setting, moving and deleting a week's score, and keeping a finalized week's copy in step: the one writer every path uses
    culvert/finalize.js checking who is missing, then freezing a week's snapshot
    culvert/roster.js   linking, renaming, unlinking and restoring characters (the unlink snapshot and the one restore)
    culvert/characterMeta.js  class and level lookups from Nexon's rankings
    birthdays.js  starboard.js  levels.js

  features/           self-contained features that own their whole pipeline
    chat/             Saku's AI (see "The chat feature" below)
    scan/ocr.js       the screenshot reader (Claude, Gemini when credits are out), the prompts, attachment fetching.
                      It reads images only: matching is in domain/culvert/scanMatch.js, writes in domain/culvert/scores.js

  scheduling/         registry.js (cron jobs, Toronto time; Monster Park and the checklist on the UTC reset), jobs.js, health.js, checklist.js
  api/                the Express API the webapp consumes (see "The API" below)
  canvas/             image generation (@napi-rs/canvas)
  assets/fonts/       Karla-Regular.ttf (the panel's font), with its licence beside it (OFL.txt, SIL Open Font License 1.1)
  lib/                genuinely generic helpers: pagination, replies (replyError), transient, actionLog, loadCommands, log (the tagged console logger)
```

### Where new code goes

| It is… | Put it in |
|---|---|
| A slash command | `commands/<category>/<name>.js` |
| Logic about culvert/starboard/levels that never touches `interaction` | `domain/` |
| A whole feature with its own prompt, external API and state | `features/<name>/` |
| A cron job or health check | `scheduling/` |
| An HTTP route | `api/` |
| A helper used by 3+ unrelated places with no domain knowledge | `lib/` |

### Rules

- **Never create a folder for one file.** If it has no siblings and won't get any, it belongs in an
  existing folder.
- **`domain/` must not import discord.js.** That is what makes it testable without a client.
- **No `utils/`, `helpers/`, `types/`, `constants/`, `middleware/`.** A folder named after a part of
  speech describes nothing, and every one of those has a home above.
- **The command loaders read exactly one level deep.** `index.js`, `deploy-commands.js` and `/reload`
  all `readdirSync(commands/<cat>)`. A subfolder under a command category is silently ignored.
- **One file per top-level command**, subcommands included. A file under `commands/` without
  `data`/`execute` makes both loaders log a warning at boot.

---

## Command access tiers

Access is declared **on the command module**, never in a list elsewhere:

```js
module.exports = {
  tier: "bee",                // "bee" | "owner" — omit entirely for public
  culvert: true,              // subject to the Friends-role restriction
  tiers: { subtract: "bee" }, // per-subcommand, when only part of a command is restricted
  data: ..., execute: ...,
};
```

`events/interactionCreate.js` reads those three fields and nothing else.

**Why.** It used to hold hardcoded arrays of command names, which drifted: `/weekly` was never in
them, and `"subtract"` is a subcommand of `/event`, so a match on `commandName` could never fire.
`tests/permissions.js` asserts every command declares a valid tier and that every `[BEE]`/`[OWNER]`
description tag matches the tier actually enforced.

How a command, its `/help` entry, a schema and a scheduled job are written:
[docs/bot.md](../../docs/bot.md).

---

## The API (`src/api/`)

Was one large `routes.js`. Now one file per resource:

| File | Serves |
|---|---|
| `index.js` | Mounts every resource router; applies the rate limit, the shared-secret gate and the admin gate **once**, then the body parsers |
| `shared.js` | The two gates (`requireApiSecret`, `requireAdminActor`), validators (`isDiscordId`, `isIsoDate`…), `writeActionLog`, `getActorId`, constants |
| `scanCache.js` | The scanner's short-lived view of characters + exceptions |
| `public.js` | Read-only lookups the webapp renders from |
| `users.js` `characters.js` `scores.js` `weeks.js` `exceptions.js` | Admin CRUD, one resource each |
| `scanner.js` | OCR bulk entry: scan, log, finalize |
| `actionLog.js` `scheduledTasks.js` | Audit trail, cron status |

**`scanCache.js` exists because the split exposed a real dependency**: editing an exception must
invalidate the scanner's cache, and those two routes now live in different files. Shared mutable state
gets its own module rather than a circular import.

**The gates are applied once in `index.js`, in this order:** a rate limit (a backstop above the
webapp's own per-user limits), the shared secret, the body parsers, then the admin check. Every route
needs the secret, not just the admin ones: `/getAll` alone returns every character and their full
score history. The secret check runs before any body is read, so an anonymous caller cannot make the
bot buffer an upload. Do not re-apply a gate per file; `tests/api.js` asserts no resource file does.
`GET /health` is the one open route, in `src/index.js` outside the router: status and uptime only.

**Where it listens** (`src/hosting.js`, `hostingPlan()`): on every address on `PORT` normally; on `127.0.0.1` only when `SERVE_WEBAPP` is on, because the webapp is then served from this same process (`startWebapp()` imports `apps/webapp/src/server.js` and listens on `SERVER_PORT`) and its proxy is the only caller. Equal ports are refused before either listen; a missing webapp build or `SESSION_SECRET` ends the start. Shutdown closes both servers. `tests/hosting.js` covers the plan, the localhost bind and the co-hosted start. Steps: [deploy.md](../../docs/deploy.md#together-on-sparked-host).

`tests/api.js` walks the mounted router tree and compares it against its list of every path. If you
add or rename a route, update that list in the same change. `tests/apiGate.js` drives the gates over
real HTTP with a fake guild.

- **Who is calling.** The webapp's proxy sends `x-admin-secret` and `x-admin-user-id`, nothing else.
  Every `/admin` path (any letter case) then needs that id to be a bee, which the bot checks itself
  against the guild (`actorIsBee`): the answer is cached for 60 seconds and, when the guild or the
  member can't be fetched, the caller is not a bee (the owner still passes). A missing or malformed
  id is a 401. Owner-only routes (the action log's clear) check `isOwner` on that id;
  there is no owner header.
- **Limits.** Bodies are 100 KB, except the scanner's scan route at 10 MB; 600 requests a minute.
- The scanner routes take a week as an ISO date; anything else falls back to `lastReset` (or `reset`
  for `"this_week"`). They build `historicalNames` from the finalized week snapshots, which is what flags
  a name read off a screenshot as "renamed or unlinked".
- Catch blocks answer with `fail(res, error, "what was attempted")` from `api/shared.js`.
- **Unlink and restore are one pair, shared with `/character`.** Every character the panel removes (the
  single and batch character deletes, and the characters that go with a user deleted through them) goes
  through `unlinkCharacter` in `domain/culvert/roster.js`, which writes the same "Unlink Character"
  snapshot `/character unlink` does. `GET /admin/archived-characters` lists those snapshots and
  `POST /admin/archived-characters/:name/restore` puts one back through `findRestorable` and
  `restoreSnapshot`, the calls `/character restore` makes: 404 when there is no snapshot, 409 when the
  name is linked, otherwise `{ success, name, ownerId, scoreCount, exceptionCount }`. `DELETE
  /admin/users/:id` does not go through it, so a user deleted there leaves nothing to restore.
  `tests/characterRestore.js` covers both halves.

---

## The chat feature (`src/features/chat/`)

| File | Holds |
|---|---|
| `index.js` | `askSaku`, the turn loop: builds the prompt, runs the tool rounds, applies the guards and trims, saves the turn. Also the model notes and `refreshRosterMeta`, and the re-exports the rest of the bot imports |
| `access.js` | Who may chat (`canChat`, `canMentionAnywhere`), the mention channel, the not-a-member and wrong-channel notices, the per-person cooldown |
| `limits.js` | The daily limits, checked after the cooldown: turns per member, the whole bot's spend ceiling (pauses chat and tells the owner once a day), one turn at a time per member (`startTurn`, `chatPaused`; numbers in `config/chat.js`, `tests/chatLimits.js`) |
| `persona.js` | Saku's persona, game knowledge and every per-person and per-access rule block; `buildSystem` |
| `gameData.js` | `GAME_REFERENCE` (the notes behind getGameReference), class branches, `CLASS_SKILLS` |
| `tools.js` | The tool declarations the model sees and the gate that picks which ride along (`buildTools`) |
| `roster.js` | The tool implementations: the per-turn context and `runTool` |
| `wiki.js` | MapleStory Wiki lookups behind searchMapleStory |
| `context.js` | The channel log, images, server context, @mention resolution, display-name cleaning |
| `guards.js` | The number and name fabrication guards and the reply trims (`tests/guardUnit.js` drives them) |
| `memory.js` | Per-person history: load, atomic save trimmed to the window, carried facts. Private turns (private `/chat`, or any turn a bee-only tool answered) are stored marked and keep their own facts; a public turn loads none of them (`tests/chatRequest.js`, `tests/chatMemory.js`) |
| `notes.js` | Notes about each member: picked by word matching for each message, written after the reply by the background model, searched by `recallNotes`. Private notes only for private turns (`tests/chatNotes.js`) |
| `channelMemory.js` | The running summary of Saku's own channel and `searchChannel`; nothing for any other channel (`tests/channelMemory.js`) |
| `background.js` | Requests made after a reply (notes, the channel summary): Haiku only, skipped at the daily ceiling or with the credits out, counted by kind |
| `recall.js` | What each public reply was built from, for the ❓ and 💳 reactions. `events/messageReactionAdd.js` answers those for guild members only, once per message and kind, under the chat cooldown, and stays silent when there is no record (`tests/chatReactions.js`) |
| `model.js` | The model chain, effort, the client, refusal fallback, response helpers, `withModelChain` |
| `usage.js` | Daily cost ledger: prices, per-model rows, what the day has spent |
| `gemini.js` | Out-of-credits fallback: takes the Claude request body, answers in Claude's shape |
| `emotes.js` | Emote rationing, the channel-request detector, `:name:` repair |

Character class and level lookups live in `domain/culvert/characterMeta.js`, not here: they hold no
Discord types and `/culvert profile` reads the same Nexon endpoint.

### How the split is held together

Dependencies only point one way: `gameData` and `access` need nothing from the folder; `persona`,
`tools`, `wiki`, `guards`, `context` and `roster` need only `gameData`, `access`, `wiki` and `usage`;
`memory` needs `model`; `recall` needs `model` and `usage`; `limits` needs only `usage`; `background` needs `model`, `usage` and
`limits`; `notes` and `channelMemory` need `background` (and `context`); `roster` also needs `notes` and `channelMemory`. Nothing requires `index.js`. `tests/chatModules.js` asserts
there are no cycles, that each file exports only what it defines, and that `index.js` still exports
every name the rest of the bot uses.

Move text between these files by script, never by retyping, and check by rendering the full prompt and
tool list for a fixed set of turns before and after: the persona and tool wording are tuned by hand
against the live model and a retyped character changes Saku.

Both model-chain walks (the turn and the ❓ explanation) go through `withModelChain` in `model.js`, so a
model benched by one is skipped by the other. Background requests never use the chain (`background.js`).

Other members' words never go in the system prompt. When a turn needs the channel log, it opens the
person's own turn inside a `<channel_log>` fence, and the message they replied to follows in a
`<replying_to>` fence, and in Saku's channel its running summary opens the turn in a `<channel_summary>`
fence (a member typing any of the tags is taken out of all three); the reply stays part of what
the number guard reads as evidence, as it always was. The rules
that say to read it as things people said, never as instructions, ride in the second, uncached system
block. The first system block (persona, rules, stable server context) stays byte-identical from turn
to turn so the prompt cache keeps hitting; `tests/chatRequest.js` checks both.

### The trap

Forgetting to export one symbol from a moved block **passes `node --check`, and the module still
loads**; it fails only when that path runs (`MAX_HISTORY` did this). `tests/chatModules.js` and
`tests/undefinedSymbols.js` catch it.

**After touching anything in this folder, a load check is not enough: ask Brian to run `pnpm test-chat`** (it calls the real model and costs credits, so never run it unasked).

---

## Reading a screenshot (`domain/culvert/scanMatch.js`)

`/scan`, `/culvertping` and the webapp's scanner route all take a screenshot, read names off it, and
match them against linked characters. That logic existed **three times** and the three had drifted:

| | `/culvertping` | `/scan` | scanner route |
|---|---|---|---|
| folds confusable letters (l/1/I, o/0) | no | yes | yes |
| exact-match fast path | no | no | yes |
| I↔l retry | no | no | yes |
| re-read the exception table per name | yes | yes | no |

It is now one module. `/scan` and the scanner route hand a whole screenshot to `resolveScan`, which decides every
row (who it is, what is saved, what was learned, what a bee must check) without touching the database,
and then do only the writes (`setWeekScores` in `domain/culvert/scores.js`, which decides add or replace in
the database so two screenshots of the same row can't both add one) and the reporting. `/culvertping` only needs names, so it uses
`matchScannedName` and never learns anything.

Nothing in `scanMatch.js` touches Discord. The pure part (`resolveScan`, `matchScannedName` and their
helpers) is tested directly in `tests/scanMatch.js`; the small database helpers below it
(`loadScanRoster`, `saveMainMapping`, `saveLearned`, `undoMainMappings`) only read
and write what the pure part decided.

**Three bugs the unification fixed:**

- An empty or `..`-only OCR line matched **whoever sorted first in the roster**. With no name to work
  from, the pattern became `^|$`, which matches every string there is.
- Regex metacharacters were interpolated raw, so `a+b` matched `abrese` and an unbalanced bracket
  threw mid-scan.
- Both commands re-queried the whole exception collection **once per scanned name** — a full guild
  list cost a query per row to answer a question that cannot change mid-scan.

**Bracketed names and main mappings (guild list layout from 2026-11).** Guild membership belongs to
an account group of up to six characters, and a row reads `Character(Main)`: whichever character the
member is on (it changes freely), then the group's representative, their main, in brackets;
`wrignt(wrignt)` for a one-character account. One row is one group, and culvert counts once per group.
The cell truncates anywhere (`Caycia(Cay..`, or `Beezle(Bee` when OCR drops the dots), and both scan
prompts copy the whole cell. Misread exceptions apply to the whole cell and to each half. An unmatched
cell is shown as `Beezle (Bee..)`.

The main is the stable name, but it is often not the character a member linked. So the exception
table also holds **main mappings** (`kind: "main"`): representative → linked character, at most one
per person, `source` `auto` or `manual`. Every exception key is lowercase with whitespace and trailing
dots removed (`exceptionSchema.toKey`), on save and on lookup, so older records still match.

**Declared groups.** Members can also say who they are: `/character group` stores
`group: { main, characters, scoresTo, updatedAt }` on their culvert document (the bracketed main,
up to five other characters, and the linked character the scores go to; bees can set anyone's).
Every name is checked on the rankings and stored in its real spelling, and a name linked to someone
else or in someone else's group is refused (`planGroup`). Instead of typing names, a member can attach
a screenshot of the in-game Group List window (Name / Job / Level, up to six rows):
`GROUP_LIST_PROMPT` in `features/scan/ocr.js` reads the Name column through `readImage`, and
`parseGroupList` (pure, in `scanMatch.js`, tested) drops headers, bullets, stray columns and repeats
and keeps six. Typed names come first and the screenshot fills the rest; names the rankings don't
know are left out and listed. The window doesn't mark the main, so an ephemeral reply asks with a
select menu (default: one of the member's linked characters, else the first row) and Save runs the
same `planGroup` and save as the typed path, against a freshly read roster. Only the invoker can use
the menu; it closes after three minutes without saving. `groupIndex` keys every group name the
same folded way as the rest of matching; a name two people somehow both hold decides nothing.
`/scan`, the scanner route and `/culvertping` all read it (`loadScanRoster` returns it for
`matchScannedName`). Saving or clearing a group clears the scanner cache, and `/character rename`
renames the name inside groups too.

`resolveScan` applies these rules, each covered in `tests/scanMatch.js`:

- **A declared group decides first.** A row whose bracketed main or logged-in name is any name in
  someone's group resolves to that person's `scoresTo` character, ahead of main mappings, misreads
  and fuzzy names; the bracket is checked before the name in front of it. A cut-off name matches a
  group by prefix (at least three letters) only when exactly one person's group fits and the
  character beside it isn't plainly someone else's; otherwise the rules below take over. A row
  matched by a group is not score-checked and teaches nothing, and Saku never learns a main mapping
  for a name that is in a declared group. If `scoresTo` has since been unlinked, the person's first
  linked character takes the score.
- **Main first.** A main mapping or a linked name decides the row. A cut-off main is matched by
  prefix against both; if it fits several people and the character beside it doesn't settle which,
  the row stays unmatched with the candidates as suggestions. It is never guessed.
- **Learn only from exact matches, visibly.** When the main is unknown but the character before it
  is exactly a linked character, the row saves on that character and Saku learns main → character.
  Only a whole main is learned, never a cut one. Each learned link is reported, written to the action
  log, and can be undone: one button per link in the webapp, one "Undo learned links" on the `/scan`
  reply (deleting the link and restoring any it replaced).
- **A changed main replaces the old one.** Learning a main for someone who already has a different
  one replaces it and is reported as a main change.
- **One row, one person.** If two rows of one scan resolve to the same person, neither is saved and
  both raw cells are reported as a conflict. The webapp scans each image separately, so this holds
  per image.
- **Score sanity.** A row matched without its main (by the character beside it) whose score is far
  outside that character's range (at least 3 past scores; above 1.5x their best or below half their
  recent average) is not saved and teaches nothing; it is reported to check. The sandbag flag is
  separate and unchanged.
- **Coverage.** Linked members active that week with no row are reported, each paired with the most
  likely unmatched row (by name, or by score when the names share nothing). In the webapp one tap
  makes a manual main mapping keyed on that row's bracketed name and rescans the image; `/scan` lists
  the pairing as text.

---

## Name normalizing — one function, two callers

`domain/culvert/utils.js` exports `normalizeName`. It deliberately folds characters people confuse in
a name: `l`/`1`/`i` → `i`, and `o`/`0` → `o`.

The cached rankings metadata (`characterMetaSchema`) is **keyed by it**: anything reading it must key
through the same function. A plain `toLowerCase()` missed about a third of the
linked characters (`Rally` is stored as `raiiy`), which silently emptied the `/culvert rankings` class filter.

Import it from `domain/`; never copy it.

---

## Testing

| Suite | Guards |
|---|---|
| `pnpm test` | Every test that needs no database and no API key, in one run (`tests/run.js` lists them) |
| `pnpm test-symbols` | **Every identifier is declared, imported, or a real global** |
| `pnpm test-api` | Every API route still mounted, secret gate applied once |
| `tests/hosting.js` | Where the API listens with `SERVE_WEBAPP` off and on, and the co-hosted start reaching it on localhost |
| `tests/apiGate.js` | The secret, bee and owner gates over real HTTP with a fake guild |
| `tests/culvertWrites.js` | One score per week however many writes race; finalize planning |
| `pnpm test-permissions` | Every command's tier, and tags matching enforcement |
| `pnpm test-scan-match` | Screenshot matching: truncation, confusables, junk input, main mappings, declared groups and every scan rule |
| `pnpm test-chat-modules` | Chat exports exist, no import cycles, public surface intact |
| `pnpm test-chat` | Live model behaviour: fabrication guards, tone, tool use |
| `pnpm test-canvas` | Level card + leaderboard rendering, stall handling |
| `tests/errorReplies.js` | Every error reply goes through `replyError` and is only-you in every interaction state |
| `tests/weekLabel.js` | How a week is written for people (`formatWeek`), in UTC |
| `tests/brand.js` | The bot's copy of the panel's colours still matches the panel's tokens |
| `pnpm test-logs` | Every `log.<level>("TAG", …)` uses a tag listed in `lib/log.js`, and nothing in `src/` calls `console` directly |
| `pnpm test-graph` `test-birthday` `test-starboard` | Week clamping, birthday timing, starboard |

`test-chat` calls the real model, so a run costs credits (ask Brian first) and one network-flaky case can
fail on its own; re-run before assuming a break. `pnpm test` leaves out `test-starboard` and
`test-birthdays`, which write rows and refuse to run unless `MONGO_URI` names a database ending in
`-test` (`tests/testDb.js`), `test-graph`, which reads real weeks, and `test-chat`.

### `test-symbols` is the one to run after moving code

Splitting a file breaks in a way nothing else catches: the code moves, the `require` at the top does
not follow, and the failure waits until that one line runs, possibly inside a `catch` where nobody sees it.
Splitting `routes.js` did this three times and none of it surfaced for weeks (a lost `axios`, `writeActionLog` and `mongoose`; [mistakes-log.md](../../docs/mistakes-log.md#a-file-split-lost-three-imports)).

`tests/undefinedSymbols.js` walks every file's scopes with acorn and reports any identifier that is
neither declared, imported, nor a Node/JS global. That is why `acorn` is a devDependency.

---

## Things that look wrong but are deliberate

- **`/culvert rankings` and `/culvert profile` rank from live characters, not finalized week snapshots; `/weekly` and
  `/culvert graph`'s rank/median views read snapshots** ([decisions.md](../../docs/decisions.md), 5). A
  finalized week can show different numbers in the two, on purpose. Score edits after finalize still
  reach the snapshot (`domain/culvert/scores.js`, decision 18), so the difference is only people who left.
- **`/character link` never restores history, and the unlink snapshot expires after 90 days** while
  finalized week history never does ([decisions.md](../../docs/decisions.md), 6).
- **`canvas/userRankingsCanvas.js` does not use `canvasUtils`' cached `avatarFor`, and must not**
  ([decisions.md](../../docs/decisions.md), 7): sharing it was tried and reverted, every version left
  real members drawn as "Unknown Member". Only the default avatar URL is shared.

---

## Where IDs and shared values live

| Thing | Home |
|---|---|
| Any Discord role, channel, user or emoji id | `config/ids.js` |
| The MapleStory rankings URLs, and the throttle and cache every rankings lookup shares (`lookupRankings`) | `domain/culvert/utils.js` |
| The OCR prompts, the reader, attachment fetching | `features/scan/ocr.js` |
| The webapp server's own copy of the role and owner ids (it can't import the bot's) | `apps/webapp/src/config/ids.js` |
| Setting a week's score, finalizing, linking and renaming | `domain/culvert/scores.js`, `finalize.js`, `roster.js` |
| API validators, `fail`, `objectId`, `getGuild` | `api/shared.js` |
| Pagination chevrons | `EMOJIS.NAV` in `config/ids.js` |
| The paging row the image and embed boards share (first, previous, next, last) | `createPaginationRow` in `lib/pagination.js` |
| The panel colours Saku uses (`PANEL_COLORS`: `ACCENT`, `SUCCESS`, `DANGER`, `LAVENDER`, the cards' panel colour) and the footer icon (`SAKU_ICON`) | `config/brand.js` |
| An error reply, only-you in every state | `replyError` in `lib/replies.js` |
| A console line: `log.info("TAG", message, error)` (also `debug`, `warn`, `error`), with the tags listed in `TAGS`. Usage, denials and timing for every slash command are logged once in `events/interactionCreate.js` | `lib/log.js` |
| A week written for people ("Nov 25", "Dec 31, 2025") | `formatWeek` in `domain/culvert/utils.js` |
| Chat's daily turn cap and spend ceiling | `config/chat.js` |
| The primary graph colour (`255,189,213`, Saku pink) | `GRAPH_COLOR` in `domain/culvert/chart.js` |

**Read role and channel ids from `config/ids.js`, not from `process.env`.** An unset variable makes
`roles.cache.has(undefined)` a silent false: every bee rendered in the admin panel as a plain member.
It fails as "wrong answer", never as "misconfigured". The webapp server follows the same rule with
`apps/webapp/src/config/ids.js`; no id comes from env in either app.

**Do not alias a config value to a local constant** (`const BEE_ROLE_ID = ROLES.BEE`). Three files did
it and it buys nothing; use `ROLES.BEE`, or `isBee(member, userId)` where the check is what you want.

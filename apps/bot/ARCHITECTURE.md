# Saku bot — architecture

Last updated: 2026-11-28

How the bot is laid out, why, and the rules that keep it that way. Read this before moving a file or
adding a folder. `AGENTS.md` at the repo root holds the rules for the whole repo and points here for
the bot's; this file explains the reasoning behind them.

---

## Layout

```
src/
  index.js            entry point: client, express, cron bootstrap, command/event loaders
  deploy-commands.js  one-off slash command registration

  commands/<cat>/     one file per TOP-LEVEL command (culvert, event, fun, user, utility)
  events/             discord.js event handlers, auto-loaded
  schemas/            mongoose models, one per collection
  config/             ids.js (roles, channels, emojis), levels.js

  domain/               business logic with NO discord.js types
    culvert/utils.js    reset dates, name matching/normalizing, the rankings URLs
    culvert/chart.js    score index, percentiles, QuickChart URLs
    culvert/scanMatch.js turning a name read off a screenshot into a linked character
    starboard.js
    levels.js

  features/           self-contained features that own their whole pipeline
    chat/             Saku's AI (see "The chat feature" below)
    scan/ocr.js       Claude OCR (Gemini when credits are out): the reader, the scan and group prompts, attachment fetching

  scheduling/         registry.js (cron jobs + DST), jobs.js, health.js, latencyMonitor.js
  api/                the Express API the webapp consumes (see "The API" below)
  canvas/             image generation (@napi-rs/canvas)
  lib/                genuinely generic helpers: pagination, checklist, transient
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
  speech describes nothing, and every one of those has a home above. `utility/` used to exist and had
  become a junk drawer of unrelated files — that is what this layout replaced.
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

**Why it changed.** It used to hold three hardcoded arrays of command names. Nothing failed when they
drifted, and they had:

- `/weekly` was documented in `/help` as bee and its description said `[BEE]`, but it was never in
  `beeCommands` — so anyone could run it.
- `"subtract"` was listed, but it is a subcommand of `/event`. The gate matched on
  `interaction.commandName`, which is `"event"`, so that entry could never fire and `/event subtract`
  was open to everyone.

Both are fixed. `tests/permissions.js` asserts every command declares a valid tier and that every
`[BEE]`/`[OWNER]` description tag matches the tier actually enforced, so the two cannot drift again.

How a command, its `/help` entry, a schema and a scheduled job are written:
[docs/bot.md](../../docs/bot.md).

---

## The API (`src/api/`)

Was one large `routes.js`. Now one file per resource:

| File | Serves |
|---|---|
| `index.js` | Mounts every resource router and applies the shared-secret gate **once** |
| `shared.js` | Validators (`isDiscordId`, `isIsoDate`…), `writeActionLog`, `getActorId`, constants |
| `scanCache.js` | The scanner's short-lived view of characters + exceptions |
| `public.js` | Read-only lookups the webapp renders from |
| `users.js` `characters.js` `scores.js` `weeks.js` `exceptions.js` | Admin CRUD, one resource each |
| `scanner.js` | OCR bulk entry: scan, log, finalize |
| `actionLog.js` `scheduledTasks.js` | Audit trail, cron status |

**`scanCache.js` exists because the split exposed a real dependency**: editing an exception must
invalidate the scanner's cache, and those two routes now live in different files. Shared mutable state
gets its own module rather than a circular import.

**The secret gate is applied once in `index.js`.** Every route needs it, not just the admin ones —
`/getAll` alone returns every character and their full score history. Do not re-apply it per file;
`tests/api.js` asserts no resource file does.

`tests/api.js` walks the mounted router tree and compares it against its list of every path. If you
add or rename a route, update that list in the same change.

- Admin identity reaches the bot in headers the webapp's proxy sets after its own bee check:
  `x-admin-user-id` (read by `getActorId` for the action log), `x-admin-username`, `x-admin-is-owner`.
- The scanner routes take a week as an ISO date; anything else falls back to `lastReset` (or `reset`
  for `"this_week"`). They build `historicalNames` from the finalized week snapshots, which is what flags
  a name read off a screenshot as "renamed or unlinked".
- Catch blocks answer with `fail(res, error, "what was attempted")` from `api/shared.js`.

---

## The chat feature (`src/features/chat/`)

| File | Holds |
|---|---|
| `index.js` | `askSaku`, the turn loop: builds the prompt, runs the tool rounds, applies the guards and trims, saves the turn. Also the model notes and `refreshRosterMeta`, and the re-exports the rest of the bot imports |
| `access.js` | Who may chat (`canChat`, `canMentionAnywhere`), the mention channel, the not-a-member and wrong-channel notices, the per-person cooldown |
| `persona.js` | Saku's persona, game knowledge and every per-person and per-access rule block; `buildSystem` |
| `gameData.js` | `GAME_REFERENCE` (the notes behind getGameReference), class branches, `CLASS_SKILLS` |
| `tools.js` | The tool declarations the model sees and the gate that picks which ride along (`buildTools`) |
| `roster.js` | The tool implementations: the per-turn context and `runTool` |
| `wiki.js` | MapleStory Wiki lookups behind searchMapleStory |
| `context.js` | The channel log, images, server context, @mention resolution, display-name cleaning |
| `guards.js` | The number and name fabrication guards and the reply trims (`tests/guardUnit.js` drives them) |
| `memory.js` | Per-person history: load, atomic save, the summary fold, carried facts |
| `recall.js` | What each public reply was built from, for the ❓ and 💳 reactions |
| `model.js` | The model chain, effort, the client, refusal fallback, response helpers, `withModelChain` |
| `usage.js` | Daily cost ledger: prices, per-model rows, what the day has spent |
| `gemini.js` | Out-of-credits fallback: takes the Claude request body, answers in Claude's shape |
| `emotes.js` | Emote rationing, the channel-request detector, `:name:` repair |

Character class and level lookups live in `domain/culvert/characterMeta.js`, not here: they hold no
Discord types and `/profile` reads the same Nexon endpoint.

### How the split is held together

Dependencies only point one way: `gameData` and `access` need nothing from the folder; `persona`,
`tools`, `wiki`, `guards`, `context` and `roster` need only `gameData`, `access`, `wiki` and `usage`;
`memory` and `recall` need `model` and `usage`. Nothing requires `index.js`. `tests/chatModules.js` asserts
there are no cycles, that each file exports only what it defines, and that `index.js` still exports
the 19 names the rest of the bot uses.

The split was made by cutting the original source text into the new files with a script, never by
retyping, and checked by rendering the full prompt and tool list for a fixed set of turns before and
after: byte-identical. Do the same for any further move: the persona and tool wording are tuned by
hand against the live model and a retyped character changes Saku.

All three model-chain walks (the turn, the summary fold, the ❓ explanation) go through
`withModelChain` in `model.js`, so a model benched by one is skipped by all.

### The trap this split has already sprung once

Moving a block into a new module and forgetting to export one symbol **passes `node --check`, and the
module still loads.** It only fails when that code path runs. `MAX_HISTORY` did exactly this and took
the chat regression from 11/11 to 0/11. `tests/chatModules.js` and `tests/undefinedSymbols.js` now
catch it.

**After touching anything in this folder, run `pnpm test-chat` — a load check is not enough.**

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

Whichever one you were reading, the other two were quietly worse at the same job. It is now one
module. `/scan` and the scanner route hand a whole screenshot to `resolveScan`, which decides every
row (who it is, what is saved, what was learned, what a bee must check) without touching the database,
and then do only the writes and the reporting. `/culvertping` only needs names, so it uses
`matchScannedName` and never learns anything.

Nothing in `scanMatch.js` touches Discord. The pure part (`resolveScan`, `matchScannedName` and their
helpers) is tested directly in `tests/scanMatch.js`; the small database helpers below it
(`loadScanRoster`, `saveScanScores`, `saveMainMapping`, `saveLearned`, `undoMainMappings`) only read
and write what the pure part decided.

**Three bugs the unification fixed**, all confirmed against the real 202-character roster:

- An empty or `..`-only OCR line matched **whoever sorted first in the roster**. With no name to work
  from, the pattern became `^|$`, which matches every string there is.
- Regex metacharacters were interpolated raw, so `a+b` matched `abrese` and an unbalanced bracket
  threw mid-scan.
- Both commands re-queried the whole exception collection **once per scanned name** — a full guild
  list cost ~200 queries to answer a question that cannot change mid-scan.

A differential run over the real roster (994 realistic OCR inputs: clean reads, truncations, l/I and
o/0 swaps, case drift, junk) matched the old behaviour on 991 and differed only on those three, in
each case by correctly returning "no match" where the old code invented one.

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

The cached rankings metadata (`characterMetaSchema`) is **keyed by it**. Anything reading that
collection must key through the same function. A plain `toLowerCase()` missed **73 of 202** linked
characters — `Adeldruu` is stored as `adeidruu`, `Rally` as `raiiy` — which silently emptied the
`/rankings` class filter for a third of the roster.

It lives in `domain/` and both `features/chat` and `commands/culvert/rankings.js` import it. Do not
copy it; that duplication is what caused the bug.

---

## Testing

| Suite | Guards |
|---|---|
| `pnpm test-symbols` | **Every identifier is declared, imported, or a real global** |
| `pnpm test-api` | Every API route still mounted, secret gate applied once |
| `pnpm test-permissions` | Every command's tier, and tags matching enforcement |
| `pnpm test-scan-match` | Screenshot matching: truncation, confusables, junk input, main mappings, declared groups and every scan rule |
| `pnpm test-chat-modules` | Chat exports exist, no import cycles, public surface intact |
| `pnpm test-chat` | Live model behaviour: fabrication guards, tone, tool use |
| `pnpm test-canvas` | Level card + leaderboard rendering, stall handling |
| `pnpm test-graph` `test-birthday` `test-starboard` | Week clamping, birthday timing, starboard |

`test-chat` calls the real model, so a run costs a little and one network-flaky case can fail on its
own; re-run before assuming a break.

### `test-symbols` is the one to run after moving code

Splitting a file breaks in a way nothing else catches: the code moves, the `require` at the top does
not follow, and **`node --check` passes and the module still loads**. The failure waits until that one
line runs — and if it sits inside a `catch`, possibly never, visibly.

Splitting `routes.js` did this three times and none of it surfaced for weeks:

| File | Lost | What it looked like |
|---|---|---|
| `api/characters.js` | `axios` | Renames silently stopped picking up a character's real capitalisation — the `ReferenceError` landed in a `catch {}` whose comment said "fallback to requested name" |
| `api/actionLog.js` | `writeActionLog` | `POST /admin/action-log` answered 500 |
| `api/exceptions.js` | `mongoose` | Editing or deleting an exception answered 500 |

`tests/undefinedSymbols.js` walks every file's scopes with acorn and reports any identifier that is
neither declared, imported, nor a Node/JS global. That is why `acorn` is a devDependency.

---

## Things that look wrong but are deliberate

- **`/rankings` and `/profile` rank from live characters, not finalized week snapshots.** The
  snapshots include everyone who has since left; placing a current member behind departed ones is not
  a rank anyone wants. `/weekly` and `/graph`'s rank/median views *do* read snapshots, so historical
  guild totals don't shrink as members leave. A finalized week can therefore show slightly different
  numbers in `/rankings` than in `/weekly`, and that is correct.
- **`/character link` never restores history.** It always starts a character at zero; putting an old
  history back is `/character restore`'s job.
- **The unlink snapshot expires after 90 days; finalized week history never does.** They are different
  stores with different purposes — one is an undo button, the other is the guild's permanent record.
- **`canvas/userRankingsCanvas.js` does not use `canvasUtils`' cached `avatarFor`, and must not.** A
  page of thirty rows is a different problem from the level card's single avatar. Routing it through
  the shared cache, or raising its 1500 ms deadline to match, was tried and reverted: every version
  that shared the machinery ended with real members rendering as "Unknown Member". Only the default
  avatar URL is shared, because a second copy of that literal is just a second thing to get wrong.
  Its member lookups are one-at-a-time for the same reason.

---

## Where IDs and shared values live

| Thing | Home |
|---|---|
| Any Discord role, channel, user or emoji id | `config/ids.js` |
| The MapleStory rankings URLs | `domain/culvert/utils.js` |
| The OCR prompts, the reader, attachment fetching | `features/scan/ocr.js` |
| API validators, `fail`, `objectId`, `getGuild` | `api/shared.js` |
| Pagination chevrons | `EMOJIS.NAV` in `config/ids.js` |
| The primary graph colour (`255,189,213`, Saku pink) | `GRAPH_COLOR` in `domain/culvert/chart.js` |

**Read role and channel ids from `config/ids.js`, not from `process.env`.** Both `api/users.js` and
`api/actionLog.js` read `process.env.BEE_ROLE_ID`/`OWNER_ID`, and an unset variable makes
`roles.cache.has(undefined)` a silent false — every bee rendered in the admin panel as a plain member.
It fails as "wrong answer", never as "misconfigured".

**Do not alias a config value to a local constant** (`const BEE_ROLE_ID = ROLES.BEE`). Three files did
it and it buys nothing; use `ROLES.BEE`, or `isBee(member, userId)` where the check is what you want.

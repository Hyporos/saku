# Mistakes log

Last updated: 2026-12-02

The history behind each rule in [mistakes.md](mistakes.md): what happened, why, and the rule it taught. Newest at the top. Entries are never removed.

## The cloud rebuilt chat without the PC's workspace header

*Found 2026-12-02.* Chat moved to Claude on the PC on 2026-10-08, left uncommitted. Cloud sessions later redid the move from `main` without seeing it, and missed that Brian's Anthropic key is not scoped to a workspace: every request needs the `anthropic-workspace-id` header, or the API answers 400 and Saku replies "Saku's brain short-circuited". The PC's other unpushed fixes (accented names, deferred replies, the Vercel page rewrite) were missing the same way.
**Cause:** work on the PC that was never pushed, and a cloud session that cannot see an uncommitted tree.
**Rule:** compare the PC's uncommitted work with the session branch before building (mistakes.md 7); the PC work is kept on branch `pc-wip-2026-10-08`.

## Docs copied facts that drifted

*Found in the 2026-11-28 audit.* CLAUDE.md listed the `/help` categories twice, differently, and only one matched `help.js`. The webapp's Copilot file said the bot's API was on port 3000 (it is 25637) and that the admin panel's writes were stubs (they are real). CLAUDE.md's "Command Pattern" spelled out the bee role and owner ids for a hand-made check, in the same file that said to use `isBee` / `isOwner`.
**Cause:** facts copied from code into several docs, with nothing checking them.
**Rule:** point at where a fact lives instead of copying it (mistakes.md 6); `docs:check` covers paths, links and env vars.

## A bee role id from env turned bees into members

`api/users.js` and `api/actionLog.js` read `process.env.BEE_ROLE_ID` / `OWNER_ID`. Unset, `roles.cache.has(undefined)` is false, so every bee showed in the admin panel as a plain member, with nothing logged.
**Cause:** an id read from an env var that wasn't set; it fails as a wrong answer, never as missing config.
**Rule:** ids come from `config/ids.js` (mistakes.md 3; `apps/bot/ARCHITECTURE.md`, Where IDs and shared values live).

## A file split lost three imports

Splitting `routes.js` into `api/` moved code whose `require` stayed behind: `axios` in `api/characters.js` (renames quietly stopped picking up a character's real capitalisation, the error landing in an empty `catch`), `writeActionLog` in `api/actionLog.js` (500s), `mongoose` in `api/exceptions.js` (500s when editing an exception). None surfaced for weeks.
**Cause:** `node --check` passes and the module loads; the missing name fails only when that line runs.
**Rule:** run `pnpm test-symbols` after moving code (mistakes.md 1).

## Hardcoded command lists drifted

`events/interactionCreate.js` held arrays of bee and owner command names. `/weekly` was described as bee but was never in the list, so anyone could run it; `"subtract"` was listed, but it is a subcommand of `/event`, so the check never fired.
**Cause:** access written in a second place, away from the command.
**Rule:** access is declared on the module (mistakes.md 2); `tests/permissions.js` checks tags against tiers.

## `/help` drifted from the commands

Command options and behaviour changed while their `/help` entries kept describing the old ones. No error and no test: members just read the wrong thing.
**Cause:** `/help` is a separate array in `help.js` that nothing compares with the commands.
**Rule:** update `/help` in the same change (mistakes.md 4; `docs/bot.md`); the `command-auditor` checks it.

## Week dates shown a day early

`new Date("YYYY-MM-DD")` is midnight UTC; formatted in a time zone west of UTC it shows the day before, so a Wednesday week read as Tuesday.
**Cause:** local-time formatting of a UTC date.
**Rule:** pass `timeZone: "UTC"` (mistakes.md 5; AGENTS.md, Saku's own rules).

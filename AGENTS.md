# AGENTS.md

Last updated: 2026-11-28

The rules for every AI agent (Claude Code, Copilot, Codex and others) and every person who changes this repo. This file holds the rules; the docs hold the detail, one place per rule. Claude-only notes are in [CLAUDE.md](CLAUDE.md). Every doc, with when to read it, is in [docs/README.md](docs/README.md).

**If this file or a doc disagrees with the code, stop and ask;** don't quietly fix either.

## What this is

Saku is the Discord bot and web admin panel for Saku, a MapleStory guild: weekly culvert scores (read off screenshots), rankings and graphs, levels, birthdays, a starboard, Saku's AI chat, and scheduled reminders. Built by Brian. A pnpm monorepo:

| Path | What it is |
|---|---|
| `apps/bot` | The Discord bot (Node, CommonJS, discord.js 14, Mongoose) and the Express API the webapp calls, port 25637. Layout and its rules: [apps/bot/ARCHITECTURE.md](apps/bot/ARCHITECTURE.md); commands, `/help`, schemas and jobs: [docs/bot.md](docs/bot.md) |
| `apps/webapp` | The admin panel (React, TypeScript, Vite, Tailwind) and its Express auth server, port 8000 in dev, on Vercel in production: [docs/webapp.md](docs/webapp.md) |

## Start of every session

1. Read [docs/handoff.md](docs/handoff.md) (where the work stands).
2. Read the [Reminders](docs/reminders.md#reminders) (what waits on Brian or his PC).
3. Read [docs/mistakes.md](docs/mistakes.md) (one-line rules past mistakes taught).

Open decisions are in [docs/decisions.md](docs/decisions.md#open-decisions); never decide one yourself.

## Non-negotiables

- **Secrets are never printed, copied into a file, committed or pasted in a chat:** `DISCORD_TOKEN`, `ADMIN_API_SECRET`, `SESSION_SECRET`, `DISCORD_CLIENT_SECRET`, `ANTHROPIC_API_KEY`, `GEMINI_API_KEY`, `MONGO_URI`. The `.env.example` files list names only.
- **Discord ids live in `apps/bot/src/config/ids.js`** and checks use `isBee(member, userId)` / `isOwner(userId)` from there. Never read an id from `process.env` in the bot, never copy one into code or docs, never alias one to a local const ([ARCHITECTURE.md](apps/bot/ARCHITECTURE.md#where-ids-and-shared-values-live)).
- **Access is declared on the command module** (`tier`, `culvert`, `tiers`), never in a list elsewhere ([ARCHITECTURE.md](apps/bot/ARCHITECTURE.md#command-access-tiers)).
- **`domain/` never imports discord.js.**
- **A command change is not done until `/help` matches it** and its `[BEE]` / `[OWNER]` tags match its tier ([bot.md](docs/bot.md#help-matches-every-command)).
- **Data that members can't get back** (scores, characters, weeks, chat memory) is never deleted or rewritten without a dry run that lists what would change, read by Brian first. Scripts that change data take a dry run by default.
- **Personal details never go to outside services** (Brian's email in a User-Agent and the like); use a generic one. What Saku itself sends where: [docs/privacy.md](docs/privacy.md).

## Saku's own rules

- **The culvert week** resets Thursday 00:00 UTC and is stored and named by its **Wednesday** (the day before). `getResetDates()` in `domain/culvert/utils.js` gives `{ reset, lastReset, nextReset }`; `lastReset` is last week's Wednesday. A week option is valid when it matches `^\d{4}-\d{2}-\d{2}$` and `dayjs(date).day() === 3` (3 is Wednesday, 4 is Thursday). Weeks are stored `YYYY-MM-DD`; a character's `memberSince` is `MMM DD, YYYY`. Date maths uses `dayjs`.
- **Week dates render in UTC.** `new Date("YYYY-MM-DD")` is UTC midnight, so showing it in a time zone west of UTC shifts it a day: always pass `timeZone: "UTC"` (`d.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })`).
- **After moving code between files, run `pnpm test-symbols`.** A moved block whose `require` did not follow still loads and only fails when that line runs.
- **Restart the bot after any bot change.** It registers every slash command on start, so a restart also picks up new, renamed or changed commands; `pnpm deploy-commands` does that part without starting it.

## Code style

- 2 spaces, LF (`.editorconfig`). Double quotes in JS; in TS follow the file.
- The bot is CommonJS (`require` / `module.exports`); the webapp is TypeScript in strict mode.
- `async` / `await`, no `.then()` chains.
- Separate a file's sections with the divider line `// ⎯⎯⎯⎯⎯ //` (copy one from an existing file).
- Comments only where the why is not obvious. No multi-line comment blocks, no `// added for X` or `// used by Y`.
- Constants are `UPPER_SNAKE_CASE`.
- No unused imports, no backwards-compat shims: if something is unused, delete it.
- Where new bot code goes: [ARCHITECTURE.md](apps/bot/ARCHITECTURE.md#where-new-code-goes). No `utils/`, `helpers/`, `types/`, `constants/` or `middleware/` folders, and no folder for one file.
- **pnpm only**, never npm or yarn.

## Definition of done

1. `pnpm check` passes: the bot's tests, the webapp's lint (0 warnings), build and tests, and `docs:check`. Quote its result. Claim something works only after running the command that proves it. GitHub Actions runs the same `pnpm check` on every push and pull request (`.github/workflows/check.yml`, decision 27); it is a second look, not a replacement for running it first.
2. Tests where they protect data, permissions or tricky logic, in the same commit. Tests stub Discord, Mongo and the models the way `apps/bot/tests/` already does. `pnpm test-chat` calls the real model and costs credits: never run it without Brian's OK.
3. A command change: `/help` and the tags match (above).
4. Docs updated in the same commit (living docs, below), `Last updated` bumped; unfinished or unchecked work added to the [Reminders](docs/reminders.md#reminders); a mistake that cost real debugging time logged in [mistakes-log.md](docs/mistakes-log.md) with its rule in [mistakes.md](docs/mistakes.md); [handoff.md](docs/handoff.md) replaced when the state moves on.
5. Say what changed, the checks run (quoted), and what is unchecked.

## Git

- **Stage by path** (`git add -- <paths>`) and read `git diff --cached --name-only` before every commit. Never `git add -A`, `git add .` or `git commit -a`: other sessions may share the tree.
- Never force-push or rewrite pushed history. Never `--no-verify`.
- **No model names and no `Co-Authored-By` lines** in commits, PRs or code comments.
- Commit subjects say what is now true, in the history's style ("Scan saves one score per week"); the body says why.
- **Pushing in a cloud session:** push the session branch (`git push -u origin <branch>`). When a finished step passes `pnpm check`, fast-forward `main` to it, because the next session starts from `main`: `git fetch origin main`, rebase if it moved (rerun `pnpm check` if it did), then `git push origin HEAD:main`. Never push `main` otherwise: unfinished or failing work stays on the branch. If it is not a fast-forward, stop and report.
- **A push to `main` deploys the webapp.** Anything in the [Reminders](docs/reminders.md#reminders) marked to happen before a deploy is cleared with Brian first.
- The guard hook (`.claude/hooks/guard.mjs`) blocks `git add -A` / `.` / `-u`, `git commit -a`, `--no-verify`, every force push (including `--mirror`, `--prune` and deleting `main`) and `git push --all` / `--branches`; a plain fast-forward push to `main` goes through, and one that is not a fast-forward is refused. Self-test: `node .claude/hooks/guard.test.mjs`.

## When to stop and ask Brian

In one message, as one short numbered list, before:

- **Anything that costs money:** Anthropic or Gemini calls beyond normal use (including `pnpm test-chat`), GitHub Actions minutes, a paid service.
- **Anything irreversible:** deleting or rewriting real data, deleting a branch or an artifact, changing Discord portal or Vercel settings.
- **Changing what guild members or bees see** beyond fixing a bug: wording, a new command, a removed one.
- **An item under [Open decisions](docs/decisions.md#open-decisions),** or a request an earlier decision settles differently.
- **A doc and the code disagreeing.**

An internal choice with one clear answer that can be undone: decide, and record it in [decisions.md](docs/decisions.md) if someone might reverse it.

## Living docs

1. A change to behaviour, commands, env vars, structure or checks updates the matching doc **in the same commit**.
2. Every doc has `Last updated: YYYY-MM-DD` under its title; bump it on edit.
3. Docs describe the current design only; replaced ideas live in [decisions.md](docs/decisions.md) as replaced or rejected.
4. Record every non-trivial decision in decisions.md (how is at its top).
5. One place per rule: rules here, Claude-only behaviour in CLAUDE.md, detail in the docs. Link to a rule; don't restate it.
6. Point at files and functions by path: no line numbers and no counts.
7. Plain words and no em dashes in docs Brian reads. Keep each file under about 20 KB; past that, split it into parts with an index.
8. A new env var goes into that app's `.env.example` in the same commit (`docs:check` fails otherwise) and into [deploy.md](docs/deploy.md).
9. `pnpm docs:check` (`scripts/docs-check.mjs`) fails on a broken link or anchor, a backticked repo path that no longer exists, a doc without `Last updated`, and an `.env.example` out of step with the code. It can't tell when a doc describes behaviour the code no longer has: that is what the same-commit rule and the `docs-drift-auditor` are for.

## Doc map

[docs/README.md](docs/README.md) lists every doc, what it covers and when to read and update it.

@AGENTS.md

# CLAUDE.md

Last updated: 2026-11-28

[AGENTS.md](AGENTS.md) (imported above) holds every rule, for every tool and person. This file adds only what is specific to Claude Code. New rules go in AGENTS.md or `docs/`, not here. Personal preferences go in `CLAUDE.local.md` (git-ignored).

## How to talk to Brian

- Answer first, in a line or two; most replies under about 8 lines. He often reads on his phone.
- No preamble, no recap, no repeating earlier messages.
- Plain words and his names for things (bees, culvert, the scanner); no coined terms or abbreviations.
- No time or effort estimates.
- Tables only for real comparisons.
- Skip ids, counts, file lists and caveats unless he must act on them.
- Ask everything you need in one message, as one short numbered list at the end.
- No screenshots unless he asks; when he does, send the image in the chat, never a file path.

## Pages for Brian

- Anything he must look at or pick is a private artifact, short, in upright phone frames, with real Saku data only. Send the link again each time it changes.
- Picks use the `pick-round` skill (settings in `.claude/design-loop.json`, page parts in `design/page-lib/`); the hub and the Master Index rows use the `hub` skill; consistency checks use `audit-pass`. The protocol is in [docs/artifacts.md](docs/artifacts.md). A pick becomes a numbered decision the same day.
- **The design-loop skills are a copy:** `.claude/skills/{hub,pick-round,design-pass,audit-pass,name-round}/` and `.claude/skills/design-loop-kit/` come from the design-loop plugin on Brian's PC. Change the plugin first, then run `node .claude/skills/design-loop-kit/sync.mjs` (`--check` reports a difference) and commit the copy ([KEEP-IN-STEP.md](.claude/skills/design-loop-kit/KEEP-IN-STEP.md)).
- Steps only Brian or his PC can do go in the [Reminders](docs/reminders.md#reminders) with exact steps; tell him once, in one line.

## Cloud sessions

- Waiting on a long job: wait for its notice or schedule a check-in (`send_later`); never poll in a loop.
- Ask before anything that costs money (AGENTS.md, When to stop and ask).
- Pushing: the session branch, then fast-forward `main` once `pnpm check` passes (AGENTS.md, Git).
- Git-ignored files made in a cloud session (research, pick pages, notes) vanish with the container. Before the session ends, publish each to a private artifact (never secrets or `.env` values), add its Master Index row, and add it to the cloud-files line in the [Reminders](docs/reminders.md#cloud-files).

## Subagents and models

- **Sonnet** (`claude-sonnet-5-5`) is the default for helper agents (`CLAUDE_CODE_SUBAGENT_MODEL` in `.claude/settings.json`); it reviews docs, screens and data.
- **Opus** (`claude-opus-5-5`) writes code and does final reviews: pass `model: opus` for those.
- **Haiku** (`claude-haiku-5-5`) only runs tests and reports; it never edits, merges or resolves conflicts.
- A brief is under about 5 KB: the goal, what's ruled out, the files to read, the checks, the commit rules, and a report of at most about 8 lines. Don't redo checks a subagent reported.
- Parallel agents that edit files each get their own worktree (`.claude/worktrees/`, git-ignored) and their own files.
- Before reporting, run the `code-review` skill at low effort on your own diff and fix what it finds.
- Read big files in line ranges (`features/chat/` and `apps/bot/ARCHITECTURE.md` are large); hand wide searches to a subagent; run builds and tests quietly with the log in a file.

## Path rules and auditors

`.claude/rules/*.md` load when you open files in their area (bot commands, the bot API, the webapp admin) and point at the doc to read first.

Read-only auditors in `.claude/agents/`, run in parallel at the end of a piece of work:

| Agent | Run it when |
|---|---|
| `command-auditor` | After adding, renaming or changing a slash command |
| `security-auditor` | After touching the bot API, the webapp auth server, sessions or secrets |
| `docs-drift-auditor` | After a large refactor or file split, or when a doc and the code disagree |

## Hooks

Set in `.claude/settings.json`:

- **Guard** (`.claude/hooks/guard.mjs`, before every Bash and PowerShell command): AGENTS.md, Git.
- **No attribution:** `attribution` is empty, so Claude Code adds no model name to commits or PRs.
- Real `.env` files can't be read; `.env.example` can.

Personal permissions go in `.claude/settings.local.json` (git-ignored), not the shared file.

## Windows notes (Brian's PC)

- The Bash tool is Git Bash; the PowerShell tool is Windows PowerShell 5.1 (no `&&`).
- `pnpm` is `pnpm.cmd`; spawn it through a shell.
- `.editorconfig` asks for LF. With `core.autocrlf` on, the working tree is CRLF and the repo LF; tests that read files split lines on `/\r?\n/`.

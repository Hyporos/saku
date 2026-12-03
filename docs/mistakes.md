# Mistakes

Last updated: 2026-12-02

Rules that past mistakes taught, one line each. **Read them at session start.** Each links the entry in [mistakes-log.md](mistakes-log.md) that explains it; open the log only when a rule's reason isn't clear. What the guard hook already blocks (AGENTS.md, Git) is left out.

## How to log one

1. Log a mistake when it costs real debugging time, not for ordinary iteration.
2. Write the entry at the top of [mistakes-log.md](mistakes-log.md): what happened, the cause, the rule and where it lives.
3. In the same change, add or sharpen its one-line rule here, with a link to the entry.

## Rules

### Moving code

1. After moving code between files, run `pnpm test-symbols`: a missing `require` still loads and fails only when that line runs. ([log](mistakes-log.md#a-file-split-lost-three-imports))

### Access and ids

2. Declare a command's access on the module (`tier`); never keep a list of command names somewhere else. ([log](mistakes-log.md#hardcoded-command-lists-drifted))
3. Never read a role or user id from `process.env` in the bot: unset, the check is silently false. Import it from `config/ids.js`. ([log](mistakes-log.md#a-bee-role-id-from-env-turned-bees-into-members))

### Commands

4. Update `/help` in the same change as the command, `desc` included: nothing fails when it drifts. ([log](mistakes-log.md#help-drifted-from-the-commands))

### Dates

5. Show a `YYYY-MM-DD` week date with `timeZone: "UTC"`; local time puts it a day early west of UTC. ([log](mistakes-log.md#week-dates-shown-a-day-early))

### Docs

6. Copy no id, list or number from code into a doc; point at where it lives. Copies drift (the help categories, the API port, the bee id in CLAUDE.md). ([log](mistakes-log.md#docs-copied-facts-that-drifted))

### Work on two machines

7. At session start, compare the PC's uncommitted work with the session branch: a cloud session cannot see it, and rebuilding the same feature from `main` dropped its fixes. ([log](mistakes-log.md#the-cloud-rebuilt-chat-without-the-pcs-workspace-header))

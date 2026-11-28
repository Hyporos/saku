# Handoff

Last updated: 2026-11-28

Where the work stands, for the next session. Read this, then the [Reminders](reminders.md#reminders) and the [Open decisions](decisions.md#open-decisions). Replace this file's contents when the state moves on; it describes now, not history.

## State

Everything is on the session branch `ccr-23bdc6cc-d7s22t`, **not on `main` and not deployed.** `main` moves by fast-forward (decision 29) once Brian has cleared the deploy blockers at the top of the Reminders, because a push to `main` deploys the webapp on Vercel.

## Done

- **The audit and its fixes:** the admin API gate, one writer for week scores with a dedupe script, a bot that survives errors, the chat file split into modules, the webapp's login, error states and keyboard use, dependencies updated within their major versions. The audit page is in the [Saku hub](https://claude.ai/artifact/94jmRq8VCefFbJ2CP6MMYS).
- **Brian's 25 picks are built** (decisions 9 to 33), with a reviewed second pass.
- **Co-hosting on Sparked Host** (decision 34): `SERVE_WEBAPP` runs the webapp inside the bot's process; the bot's API then listens on localhost only. Vercel keeps working until he drops it. [deploy.md](deploy.md) has the steps, and the weekly dump steps moved to [backups.md](backups.md).
- **The archived view with Restore** (decision 35): one Characters table with an Active / Archived switch; panel unlinks are restorable like Discord ones. The daylight saving button is gone.
- **Checks at hand-off:** `pnpm check` passes: bot tests "all 31 passed", webapp lint clean, build done, "Tests  55 passed (55)" and the server tests "all passed", "docs:check: 29 docs and both env examples are in step." GitHub Actions ran the same check green on both pushes. Nothing was run against a real database, Discord or Sparked Host.

## Waiting on Brian

1. The [Reminders](reminders.md#reminders), deploy blockers first: `SESSION_SECRET`, the dedupe dry run, the Sparked Host panel questions, then the switch-over, HTTPS and the Discord redirect.
2. The open sub-questions in [decisions.md](decisions.md#open-decisions): the two chat cap numbers and the Monster Park and checklist timing.
3. The hard-to-read text pick (decision 24), in the Saku hub under To pick.
4. Whether older chat summaries are cleared or left (a Reminder).

## Next

1. Mongoose 8 (decision 30), after he has tried the score writes live.
2. Then the [backlog](backlog.md).

## Open pages

- The Saku hub: https://claude.ai/artifact/94jmRq8VCefFbJ2CP6MMYS. Under To pick: Saku next steps (what waits on Brian and eight questions, saved as `picks/saku-next-2026-11`) and Hard to read text (`picks/saku-contrast-2026-11`). The audit page is under Done.

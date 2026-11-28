# Handoff

Last updated: 2026-11-28

Where the work stands, for the next session. Read this, then the [Reminders](reminders.md#reminders) and the [Open decisions](decisions.md#open-decisions). Replace this file's contents when the state moves on; it describes now, not history.

## Done

- **The 2026-11-28 audit and its fixes,** on the session branch, not yet on `main` and not deployed. What was fixed, group by group, is on the audit page in the [Saku hub](https://claude.ai/artifact/94jmRq8VCefFbJ2CP6MMYS). In short: the admin API gate (site and bot), one writer for week scores with a dedupe script, a bot that survives errors and shuts down cleanly, the chat file split into modules, the webapp's login, error states, keyboard use and structure, and dependencies updated within their major versions.
- **The agent workflow** (decision 1): AGENTS.md and a thin CLAUDE.md, the guard hook, path rules and auditors, `docs/`, `docs:check`, the `.env.example` files, and the design-loop skills with a Saku page library.
- **Checks at hand-off:** `pnpm check` passes (bot tests, webapp lint, build and tests, docs check). Nothing was run against a real database or Discord: see Reminders 2, 3 and 7.

## Waiting on Brian

1. The 25 calls on the audit page in the hub. They are the [Open decisions](decisions.md#open-decisions); a pick becomes a numbered decision the same day.
2. The [Reminders](reminders.md#reminders): the deploy order and `SESSION_SECRET`, the dedupe dry run, `pnpm test-chat`, the live try of the score writes.
3. How `main` moves (open decision 21): until then agents push their branch only.

## Next

1. Read his picks from the hub (`picks/saku-audit-2026-11`), record each as a decision, and build the ones he chose. The privacy and chat-spend ones (1 to 4) come first.
2. The [backlog](backlog.md): the small known gaps from the final review, then the half-built features he keeps.
3. One major upgrade at a time (open decision 22), React Router 7 first: it clears the last two advisories.

## Open pages

- The Saku hub: https://claude.ai/artifact/94jmRq8VCefFbJ2CP6MMYS (the audit page is under To pick).

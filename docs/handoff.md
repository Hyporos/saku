# Handoff

Last updated: 2026-12-01

Where the work stands, for the next session. Read this, then the [Reminders](reminders.md#reminders) and the [Open decisions](decisions.md#open-decisions). Replace this file's contents when the state moves on; it describes now, not history.

## State

Everything is on the session branch `ccr-23bdc6cc-d7s22t`, **not on `main` and not deployed.** **`main` does not move until Brian says go**, and he says it after three steps: `SESSION_SECRET` is on Vercel, he has read the dedupe dry run, and the bot is updated first. A push to `main` deploys the webapp on Vercel, so nothing else moves it (decision 29).

## Done

- **The audit and its fixes:** the admin API gate, one writer for week scores with a dedupe script, a bot that survives errors, the chat file split into modules, the webapp's login, error states and keyboard use, dependencies updated within their major versions. The audit page is in the [Saku hub](https://claude.ai/artifact/94jmRq8VCefFbJ2CP6MMYS).
- **Brian's 25 picks are built** (decisions 9 to 33), with a reviewed second pass.
- **Co-hosting on Sparked Host** (decision 34): `SERVE_WEBAPP` runs the webapp inside the bot's process. Vercel stays as a fallback for now (decision 41). [deploy.md](deploy.md) has the steps; [backups.md](backups.md) the weekly dump.
- **The archived view with Restore** (decision 35), and a user deleted from the Users tab now leaves restorable characters (decision 39).
- **His 2026-11-28 answers are built:** the chat ceiling is 2 dollars a day with 30 turns left in place (36); the script that clears old chat memory (37, waits on his dry run); Monster Park and the weekly checklist follow the game's reset (38); members may read any character's scores, as is (40); the domain is his but not on Cloudflare (41); the hard-to-read text picks, with the field edge at grey 35% under the 3 to 1 minimum by his choice (42). The hub's two pages, Saku next steps and Hard to read text, are answered and under Done.
- **The design pass** (2026-12-01, decision 43): Brian asked for the panel and Saku in Discord to be consistent all the way through. A walk of every screen, state and control made [design-moments.md](design-moments.md). Its fix and build rows are built (tokens, type, shape, buttons, fields, dialogs, lists, the scanner, transitions, Discord colours, wording and controls); the tokens and shared parts are in [webapp-theme.md](webapp-theme.md) and the reply conventions in [bot.md](bot.md#how-a-reply-is-written). What waits on a round is marked open in the list.
- **Checks:** `pnpm check` passes: bot tests "all 32 passed", webapp lint clean, build done, "Tests  64 passed (64)" and the server tests "all passed", "docs:check: 29 docs and both env examples are in step." GitHub Actions runs the same check on every push. Nothing was run against a real database, Discord or Sparked Host.

## Waiting on Brian

1. Say "go" for `main`, once `SESSION_SECRET`, the dedupe dry run and the bot update are done.
2. The [Reminders](reminders.md#reminders), deploy blockers first, then the Sparked Host panel questions, the switch-over, HTTPS (his domain must go on Cloudflare, or use the host's own proxy), the Discord redirect, and the chat memory dry run once the new bot is live.
3. He may want to look at the field edge on his phone: he chose it under 3 to 1.
4. Optionally, a number of chat turns other than 30.
5. The ten design rounds in the hub, in answer order (the first four, the whole look, brand, type and icons, and motion, come first because the rest hang on them), and the four built on 28 November. Read his picks from the hub's database, record each as a decision, then build to the pick with a fidelity pass (the `pick-round` skill).
6. The new lines of text and the other design pass checks in the [Reminders](reminders.md#reminders) (items 11 and 12).

## Next

1. For each design round he picks: read the picks, record the decision, build to the pick with a fidelity pass, and move its rows out of [design-moments.md](design-moments.md) into the theme's doc. Write the motion doc (every animation, its duration and its Reduce motion row) once the motion round is picked; the list is deleted when no row is open.
2. Mongoose 8 (decision 30), after he has tried the score writes live.
3. Then the [backlog](backlog.md).

## Open pages

- The Saku hub: https://claude.ai/artifact/94jmRq8VCefFbJ2CP6MMYS. Under To pick: the ten design rounds and four rounds for panel parts built on 28 November without one (Archived characters, Member dashboard, Small states, Words; keys in [decisions.md](decisions.md#open-decisions)). The audit, Saku next steps and Hard to read text pages are under Done.

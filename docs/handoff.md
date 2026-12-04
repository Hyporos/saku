# Handoff

Last updated: 2026-12-03

Where the work stands, for the next session. Read this, then the [Reminders](reminders.md#reminders) and the [Open decisions](decisions.md#open-decisions). Replace this file's contents when the state moves on; it describes now, not history.

## State

Everything is on the session branch `ccr-23bdc6cc-d7s22t`, **not on `main` and not deployed.** **`main` does not move until Brian says go**, and he says it after three steps: `SESSION_SECRET` is on Vercel, he has read the dedupe dry run, and the bot is updated first. A push to `main` deploys the webapp on Vercel, so nothing else moves it (decision 29).

## Done

- **The audit and its fixes:** the admin API gate, one writer for week scores with a dedupe script, a bot that survives errors, the chat file split into modules, the webapp's login, error states and keyboard use, dependencies updated within their major versions. The audit page is in the [Saku hub](https://claude.ai/artifact/94jmRq8VCefFbJ2CP6MMYS).
- **Brian's 25 picks are built** (decisions 9 to 33), with a reviewed second pass.
- **Co-hosting on Sparked Host** (decision 34): `SERVE_WEBAPP` runs the webapp inside the bot's process. Vercel stays as a fallback for now (decision 41). [deploy.md](deploy.md) has the steps; [backups.md](backups.md) the weekly dump.
- **The archived view with Restore** (decision 35), and a user deleted from the Users tab now leaves restorable characters (decision 39).
- **His 2026-11-28 answers are built:** the chat ceiling is 2 dollars a day with 30 turns left in place (36); the script that clears old chat memory (37, waits on his dry run); Monster Park and the weekly checklist follow the game's reset (38); members may read any character's scores, as is (40); the domain is his but not on Cloudflare (41); the hard-to-read text picks, with the field edge at grey 35% under the 3 to 1 minimum by his choice (42). The hub's two pages, Saku next steps and Hard to read text, are answered and under Done.
- **The design pass** (2026-12-01, decision 43): Brian asked for the panel and Saku in Discord to be consistent all the way through. The walk's fix and build rows are built (tokens, type, shape, buttons, fields, dialogs, lists, the scanner, transitions, Discord colours, wording and controls).
- **The fourteen design rounds are picked and built** (2026-12-02, decisions 44 to 57): the whole look and done is green (44), brand (45), type and icons (46), motion (47), on a phone (48), lists (49), detail pages (50), the scanner (51), Saku in Discord (52), Discord replies (53), archived characters (54), the member dashboard (55), small states (56) and words (57). The tokens, icons, phone patterns and screens are in [webapp-theme.md](webapp-theme.md) and [webapp-screens.md](webapp-screens.md), every animation in [motion.md](motion.md), the bot's side in [bot.md](bot.md#how-a-reply-is-written), what each pick taught in [taste.md](taste.md). **The design pass is not closed:** [design-moments.md](design-moments.md) keeps the six rows still open (small radii, editing a score on a phone, the Action Log's time zone, the dashboard graph's colour, scheduled post footers, and the two dashboard questions he did not pick).
- **Checks:** `pnpm check` passes: bot tests "all 32 passed", webapp lint clean, build done, "Tests  64 passed (64)" and the server tests "all passed", "docs:check: 29 docs and both env examples are in step." GitHub Actions runs the same check on every push. Nothing was run against a real database, Discord or Sparked Host.

- **The PC is in step** (2026-12-02): its uncommitted work from 2026-10-08 is kept on branch `pc-wip-2026-10-08`, and the parts the cloud lacked are carried over: the `anthropic-workspace-id` header (without it every chat turn and scan fails, the "brain short-circuited" reply), accented character names, deferred replies in `/exception`, `/birthday` and `/say`, the Vercel page rewrite, and the OCR, name and level tests. The week-score dedupe dry run ran on the PC: no duplicate weeks.

- **Saku's memory** (2026-12-03, decision 61): notes about each member and a summary of Saku's own channel, with `recallNotes` and `searchChannel` as backup, built on branch `saku-sync` from the [plan](superpowers/plans/2026-12-03-saku-memory.md). Tested with stand-ins only; not yet deployed or tried live.

- **The admin panel loads again** (2026-12-03): it reaches the bot through Sparked Host's reverse proxy, `https://saku.sparked.network`, set as Vercel's `BOT_API_URL` ([deploy.md](deploy.md#the-bot-on-sparked-host-today)).
- **Saku's memory is live** (2026-12-03): notes are being written on the host, and the old summary became 14 notes.
- **Saku looks at more images** (2026-12-03): besides attachments, stickers, pictures from pasted links and the images in the message an @mention replies to ([bot.md](bot.md)).

## Waiting on Brian

1. Say "go" for `main`, once `SESSION_SECRET`, the dedupe dry run and the bot update are done.
2. The [Reminders](reminders.md#reminders), deploy blockers first, then the Sparked Host panel questions, the switch-over, HTTPS (his domain must go on Cloudflare, or use the host's own proxy), the Discord redirect, and the chat memory dry run once the new bot is live.
3. He may want to look at the field edge on his phone: he chose it under 3 to 1.
4. Optionally, a number of chat turns other than 30.
5. The questions the rounds left: the dashboard's two unpicked questions, the scanner's panel order on a phone, Saku's "no change" image, and a look on his phone at the screens the scanner builder laid out ([Reminders](reminders.md#reminders), items 10 to 10b).
6. The merged `/culvert` command and the ask-first logging of `/chat` are carried over from `pc-wip-2026-10-08` (decision 58): restart the bot and try them ([Reminders](reminders.md#reminders), item 12a). The tagged console logger is carried over too (decision 59).
6a. Saku's memory: try it in Saku's yaps channel and say how it feels ([Reminders](reminders.md#reminders), item 12b; the deploy and the summary conversion are done).
7. The new lines of text and the other design checks in the [Reminders](reminders.md#reminders) (items 11 and 12), and restarting the bot so the new cards, colours and only-you errors show.

## Next

1. The six open rows in [design-moments.md](design-moments.md); then close the pass (delete the list and its README row, run the `audit-pass` skill over what the pass touched).
2. Known loose ends from the build: text fields are 42px tall on a phone, under the 44px touch rule (a field cannot take the hit area, so reaching 44 means a taller field everywhere); the phone's Back gesture leaves the page instead of closing an open sheet, as before the build (Brian is asked in the [Reminders](reminders.md#reminders)); at 1280 the Scheduled Tasks loading rows do not match its real rows, whose height depends on their text.
3. Mongoose 8 (decision 30), after he has tried the score writes live.
4. Then the [backlog](backlog.md).

## Open pages

- The Saku hub: https://claude.ai/artifact/94jmRq8VCefFbJ2CP6MMYS. The fourteen design rounds are answered (decisions 44 to 57); only the Member dashboard's past scores and no character linked questions are open. The audit, Saku next steps and Hard to read text pages are under Done.

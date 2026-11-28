# Backlog

Last updated: 2026-11-28

Half-built features and known larger jobs, so they aren't lost. Nothing here is decided: what members or bees would see is Brian's call ([Open decisions](decisions.md#open-decisions)). The 2026-11-28 calls are decisions 9 to 33 and are no longer listed here.

## Half built

1. **"Missing scores this week" toggle** on the scores tab: a `TODO` in `apps/webapp/src/components/Footer.tsx`.
2. **Panel versions of bot-only tools:** `/culvertping` and `/export` have no panel counterpart; the footer also lists an error console, crash log, job manager, backfill trigger and server status, none built. There is no health page.
3. **Members managing their own data:** no `/forget` and no way to clear chat memory (`/birthday clear` exists). Left as is, decision 12.
4. **Restoring from a roster copy:** finalizing a week from the panel writes a roster copy on the bot host (the last 10 are kept), but nothing reads them back.
5. **Removing a starboard copy on request:** a copy only goes when the original message is deleted.

## Small known gaps (from the final review, 2026-11-28)

None is exploitable or loses data; each is a choice or a small job.

1. **The proxy has no timeout on its call to the bot.** A hung bot holds the request until the host cuts it. A scan can fairly take two minutes, so the value is a choice.
2. **No request limit on `/bot/*` before login.** Those calls get a 401 at once and never reach the bot.
3. **A bee whose role is removed mid-session** keeps the panel on screen with "could not load" messages until the session ends, instead of the bees-only page.
4. **A Discord hiccup during the bot's live bee check** is remembered as "not a bee" for a minute, so a real bee can be locked out for that long.
5. **Finalizing from the panel writes the week, then the action log.** If the log write fails the call answers with an error although the week is finalized.
6. **Chat memory at its size cap:** two saves at the same moment can leave the two oldest messages out of the summary. No turn is lost.
7. **Scanner:** when every image of a rescan fails, the "last scan" kept can be the earlier one.
8. **Toasts** carry a second copy for screen readers. Check once with a screen reader that each is read only once.
9. **`apps/bot/ARCHITECTURE.md`** is a little over the 20 KB mark; its scan-matching section is long and still true.
10. **Log out is still a link (GET).** Making it a POST needs the two links turned into forms.
11. **Alliance and Legacy roles** are still matched by name in the leave log: their ids are not in `config/ids.js`.

## Major upgrades (decision 30)

One at a time, each with its own pass and the bot run against Discord afterwards. Order: React Router 7 is done (it cleared the last two security advisories in what ships), Mongoose 8 next (also lets `.npmrc` drop its `DEP0040` warning setting), then the rest:

- Express 5
- React 19
- Vite 8
- Tailwind 4
- cron 4
- @google/genai 3
- ESLint 10
- TypeScript 7

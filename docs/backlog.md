# Backlog

Last updated: 2026-11-28

Half-built features and known larger jobs, so they aren't lost. Nothing here is decided: what members or bees would see is Brian's call ([Open decisions](decisions.md#open-decisions)). The 2026-11-28 calls are decisions 9 to 33 and are no longer listed here.

## Half built

1. **"Missing scores this week" toggle** on the scores tab: a `TODO` in `apps/webapp/src/components/Footer.tsx`.
2. **Panel versions of bot-only tools:** `/culvertping` and `/export` have no panel counterpart; the footer also lists an error console, crash log, job manager, backfill trigger and server status, none built. There is no health page.
3. **Members managing their own data:** no `/forget` and no way to clear chat memory (`/birthday clear` exists). Left as is, decision 12.
4. **Restoring from a roster copy:** finalizing a week from the panel writes a roster copy on the bot host (the last 10 are kept), but nothing reads them back.
5. **Removing a starboard copy on request:** a copy only goes when the original message is deleted.

## Small known gaps (open after the 2026-11-28 passes)

None is exploitable or loses data unless said; each is a choice or a small job.

1. **The proxy has no timeout on its call to the bot.** A hung bot holds the request until the host cuts it. A scan can fairly take two minutes, so the value is a choice.
2. **Two restores of one name at the same moment** were not tried against a real database: the character should be added once, but the restore can be logged twice.
3. **No request limit on `/bot/*` before login.** Those calls get a 401 at once and never reach the bot.
4. **A bee whose role is removed mid-session** keeps the panel on screen with "could not load" messages until the session ends, instead of the bees-only page.
5. **A Discord hiccup during the bot's live bee check** is remembered as "not a bee" for a minute, so a real bee can be locked out for that long.
6. **Finalizing from the panel writes the week, then the action log.** If the log write fails the call answers with an error although the week is finalized.
7. **After a failed copy write on a delete in a finalized week,** the log line asks to save the score again, though nothing can be saved: the score is gone. The copy keeps the deleted entry until the week is finalized again.
8. **Chat memory at its size cap:** two saves at the same moment can leave the two oldest messages out of the summary. No turn is lost.
9. **A chat turn that crosses midnight Pacific** is counted on the earlier day, and two day-turnover loads at once can lose in-memory counts until restart. At most one free turn.
10. **The starboard's edit refresh** can briefly put the old text back until the next star change: an edit and a star change at the same moment.
11. **Scanner:** when every image of a rescan fails, the "last scan" kept can be the earlier one.
12. **Overlapping deletes in the panel** can make a row flicker back until the second refresh lands. A write is never wrong.
13. **Co-hosted, someone who reaches the webapp's port directly** (not through the HTTPS front) can fake the forwarding headers: that dodges the per-address limit on `/auth`, nothing more. Settle it once the HTTPS front is chosen: with a tunnel the webapp can listen on localhost only; with a proxy, `trust proxy` takes the proxy's addresses.
14. **The session cookie** could take the `__Host-` prefix in production, so a cookie planted from a sibling subdomain cannot win. Needs control of a host under the site's domain.
15. **Any signed-in member can read any character's scores** through the proxy (`/api/character/<name>`, `/api/rankings/<name>`), the same as `/profile` shows in Discord; only `/api/user/<id>` is limited to their own. Brian's call whether to narrow it.
16. **Toasts** carry a second copy for screen readers. Check once with a screen reader that each is read only once.
17. **Log out is still a link (GET).** Making it a POST needs the two links turned into forms.
18. **Alliance and Legacy roles** are still matched by name in the leave log: their ids are not in `config/ids.js`.
19. **CI has not run yet** (Reminders): native installs during `pnpm install --frozen-lockfile` are the main untested risk on a first run.
20. **`apps/bot/ARCHITECTURE.md` is over 20 KB.** Its scan-matching section is long and still true; a split would break anchors the code links to.
21. **Not built from the hosting pass:** starting `cloudflared` from the bot's launcher, and a CI step that uploads `apps/webapp/dist` for download. Worth building only if the panel cannot run two programs or cannot build the frontend.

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

# Backlog

Last updated: 2026-12-02

Half-built features and known larger jobs, so they aren't lost. Nothing here is decided: what members or bees would see is Brian's call ([Open decisions](decisions.md#open-decisions)). The 2026-11-28 calls are decisions 9 to 33 and 36 to 42 and are no longer listed here (members reading any character's scores is decision 40; a deleted user's characters are restorable, decision 39).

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
15. **Toasts** carry a second copy for screen readers. Check once with a screen reader that each is read only once.
16. **Log out is still a link (GET).** Making it a POST needs the two links turned into forms.
17. **Alliance and Legacy roles** are still matched by name in the leave log: their ids are not in `config/ids.js`.
18. **`apps/bot/ARCHITECTURE.md` is over 20 KB.** Its scan-matching section is long and still true; a split would break anchors the code links to.
19. **Not built from the hosting pass:** starting `cloudflared` from the bot's launcher, and a CI step that uploads `apps/webapp/dist` for download. Worth building only if the panel cannot run two programs or cannot build the frontend.

## Cut or simplify

From a whole-bot review (the cloud branch `ccr-08f534f3-bkx3j1`, file `CULL.md`, reviewed up to its commit `5afe99b`). Only what is still open here is listed; nothing is decided, and anything members or bees would see is Brian's call. Done since: `/guildprofile` is gone, the daylight-saving toggle is gone (decision 21), the `searchMapleStory` wording is fixed, `.vs/` is untracked, and the test scripts are wired up.

### Clear cuts

1. **Channel latency monitor** (`apps/bot/src/scheduling/latencyMonitor.js`, `apps/bot/src/data/channel-ips.json`, `apps/bot/src/data/latencyMessage.json`, `CHANNELS.LATENCY` in `apps/bot/src/config/ids.js`, the start call and the `LATENCY_MONITOR` switch in `apps/bot/src/events/ready.js`, the `stopLatencyMonitor` require and call in `apps/bot/src/index.js`). The review branch removed it in `5afe99b`; it is still here. Candidate only: keep until Brian says.
2. **`/reload`** (`apps/bot/src/commands/utility/reload.js`): commands re-register on every boot, and a restart does more. Remove from `/help` too.
3. **`/finalize`** (`apps/bot/src/commands/culvert/finalize.js`): an older copy of the panel's finalize (`apps/bot/src/domain/culvert/finalize.js`, `apps/bot/src/api/scanner.js`); check it still matches (action log, roster copy) or retire it. See the last item under smaller simplifications.
4. **Chat number guard** (`unsupportedNumbers`, `numberTokens`, `HEDGED_RE` in `apps/bot/src/features/chat/guards.js`, used in `apps/bot/src/features/chat/index.js`): it only logs a warning. Keep the name guard. Update `apps/bot/tests/guardUnit.js` and `apps/bot/tests/chatModules.js`.
5. **Gemini out-of-credits fallback** (`apps/bot/src/features/chat/gemini.js`, the Gemini branch in `apps/bot/src/features/scan/ocr.js`, `creditsOut` / `benchCredits` in `apps/bot/src/lib/transient.js`, `apps/bot/src/features/chat/model.js`): only runs at a zero balance; auto-reload on the Anthropic account replaces it. Drops the `@google/genai` dependency (also in the major upgrades below).
6. **Small dead bits:** `EMOJIS.SAKU_SMUG` in `apps/bot/src/config/ids.js` (no user); `toRequest` / `toMessage` exports of `gemini.js`; the `isBee` re-export in `apps/bot/src/features/chat/index.js` (`apps/bot/src/commands/fun/chat.js` can import from `config/ids.js`); check the Haiku price in `apps/bot/src/features/chat/usage.js` (Haiku can still be a chat model id).
7. **`apps/bot/scripts/starboardBackfill.js`** (script `starboard-backfill`): a one-off, if it has been run. Removing it orphans `starrersOf`, `snapshot` and `originalIdOf` in `apps/bot/src/domain/starboard.js` and `recoveredFromPost` in `apps/bot/src/schemas/starboardSchema.js`.

### Bigger tradeoffs

1. **XP and levels** (`apps/bot/src/events/messageCreate.js`, `apps/bot/src/commands/user/user.js`, `apps/bot/src/canvas/userLevelCanvas.js`, `apps/bot/src/canvas/userRankingsCanvas.js`, `apps/bot/src/domain/levels.js`, `apps/bot/src/config/levels.js`): a database read and write per user per minute on every message. Nothing else depends on it; `userSchema` stays (birthdays).
2. **The ❓ and 💳 reactions** (`apps/bot/src/events/messageReactionAdd.js`, `explainTurn` in `apps/bot/src/features/chat/index.js`): no owner or bee check there; ❓ can trigger a paid model call and posts publicly. Make owner-only or cut.
3. **Chat model cost** (`apps/bot/src/features/chat/model.js`, prompt blocks in `apps/bot/src/features/chat/index.js` and `gameData.js`): Opus first with a large fixed prompt, so most turns in a quiet guild pay a fresh cache write. Options: `summarize()` and `explainTurn()` on Haiku, Sonnet as primary, trim the long game notes into the on-demand game reference.
4. **Per-person tone rules** (`apps/bot/src/features/chat/persona.js`): hardcoded rules for the owner, Dannis, Miche and the unfiltered banter; each splits the prompt cache. Replace with a map of user id to a one-line tone note.
5. **Starboard catch-up on restart** (`reconcileStarboard` in `apps/bot/src/domain/starboard.js`): on every boot sweeps the last 100 messages of every live text channel (the board itself is one 100-post fetch). Limit the sweep to the last day or a few channels; maybe cut `/starboard top`, `user` and `random`.
6. **`/help` is hand-written** (`apps/bot/src/commands/utility/help.js`): drifts from the commands. Generate it from each command's `data` and `tier`.
7. **`/event`** (`apps/bot/src/commands/event/event.js`, `apps/bot/src/schemas/eventSchema.js`, `CHANNELS.EVENT`, `apps/bot/tests/event.js`): cut if the mob-count event is over.

### Smaller simplifications

1. **Roster top-up during chat** (`warmCharacterMeta` called from `apps/bot/src/features/chat/roster.js`): the daily `refreshRosterMeta` already covers it, and Nexon refuses bursts. Drop the per-turn top-up.
2. **Channel-luck joke** (`CHANNEL_WORD` in `apps/bot/src/features/chat/emotes.js`): the sentence stripper can replace a whole answer with a stock line. Drop the stripper or the bit.
3. **Usage ledger** (`apps/bot/src/features/chat/usage.js`): two database upserts per model request and a hand-kept price table. Keep one daily counter; make the `getUsage` chat tool owner-only or drop it.
4. **Nickname-change log** (`apps/bot/src/events/guildMemberUpdate.js`): duplicates Discord's audit log.
5. **Crash reporter** (`apps/bot/src/scheduling/health.js`): hardcoded `/home/container/.apollo/crashes` path; simplify to "post the newest crash file if newer than the last boot", or cut.
6. **Two score routes** (`apps/bot/src/api/scores.js`): `/admin/scores/:character/:date` and `/admin/scores/by-id/:scoreId`; the panel (`apps/webapp/src/features/admin/hooks/useAdminMutations.tsx`) uses both. Settle on one.
7. **Admin edits in two places:** which owns them, the Discord commands (scan, finalize, character link / rename / correct / changeid, wall of shame) or the panel. Retire the other half.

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

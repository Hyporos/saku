# Reminders

Last updated: 2026-11-28

What waits on Brian or his PC. Agents add a reminder for anything only he can do or check, with exact steps and the result to send back, and remove it once it's done. Tell him once, in one line.

## Reminders

What blocks a deploy first, then what to check right after it, then what waits on a choice or a number from you, then the rest. A push to `main` deploys the site on Vercel, so the first items are cleared before it. Deploy order: the bot before the site, or together; co-hosted they are one start.

**`main` moves when you say go** (decision 29), after the first three items: `SESSION_SECRET` on Vercel, the dedupe dry run read, and the bot updated first. Nothing is built for it; say "go" when they are done.

1. **Before the deploy: `SESSION_SECRET` is set** wherever the webapp runs: Vercel (the Saku project, Settings, Environment Variables, Production), and the host's variables if you co-host (the switch to the host item). The server refuses to start in production without it. If it is missing, add a long random value (for example the output of `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`, run on the PC, never pasted in a chat). The login is a signed cookie (decision 14), so **everyone signed in is signed out once** when this deploys, and again if the value changes. Send back: "SESSION_SECRET set".
2. **Before anything writes: run the week-score dedupe as a dry run and read its list.**
   1. On the PC, in the repo, with the bot's `.env` in place (it only reads): `pnpm --filter bot dedupe-week-scores`.
   2. Read the two lists: weeks where every copy has the same score (it can remove the extras), and weeks whose copies differ (you settle those by hand in the panel's score editor).
   3. Send back: "dedupe list OK" or what looks wrong. Only after that, `pnpm --filter bot dedupe-week-scores -- --apply` removes the same-score extras. It is safe to run twice.
3. **Look at the Sparked Host panel and send back what each shows** (decision 34), so the switch below can be checked: 1) Startup tab: is the start a "file to run" field or a full command, and what is it today? 2) Network tab: the primary port number, and whether an anchor icon (reverse proxy) is there; if so, does its address open with https? 3) The plan's memory. 4) Does the console take shell commands (for `pnpm install` and `pnpm host:build`), or only talk to the running bot? Detail: [deploy.md](deploy.md#what-sparked-host-offers).
4. **Switch the webapp onto the host** (optional; Vercel keeps working until you drop it). Steps: [deploy.md](deploy.md#first-time-on-the-panel).
   1. Build the frontend (`pnpm host:build` on the host, or on the PC and upload `apps/webapp/dist`).
   2. Add the variables from [deploy.md](deploy.md#variables) to the bot's `.env` or the panel's Variables tab, and `PORT=25638` if the primary port is 25637.
   3. Set the file to run to `scripts/host-start.js` (or keep today's start plus `SERVE_WEBAPP=1`) and restart.
   4. Send back the two console lines: `Server Started at 127.0.0.1:...` and `Webapp served on port ...`.
5. **Put HTTPS in front, then tell Discord the new address.** sakubot.com is yours but not on Cloudflare (decision 41), so pick one: **A)** Sparked Host's own reverse proxy, if the panel has one on your plan (Network, the anchor icon on the primary port); or **B)** add the domain to Cloudflare, which is free: the steps are in [deploy.md](deploy.md#putting-the-domain-on-cloudflare). Mail and other records must be copied over first; Cloudflare's import does most of them. Then add `https://<site>/auth/callback` under Redirects in the Discord Developer Portal, OAuth2. Log in as a bee and open a panel tab. Send back: which one you chose, and "login works" or the error.
6. **After the deploy: restart the bot,** so the chat and score code, the restore route and the command list are new (`/guildprofile` goes, decision 19). Then look at the slash menu. On the host, also delete the old file `dst-state.json` in the bot's `src/data` folder if it is still there; nothing reads it now. Send back: "guildprofile gone" or what shows.
7. **After the deploy: check the reminder times** (decision 21). Every job runs on Toronto time all year, except Monster Park and the weekly checklist, which follow the game's reset in UTC (decision 38); if the host was on another zone, some posts were hours off before and now come right. The next one is the Monday 8:00 AM Toronto culvert reminder in #saku. Send back: the time it arrived, what the panel's Scheduled Tasks page shows for it (8:00 AM), and the host's time zone if you know it. Also check the Sunday and Thursday reset posts arrive at 00:00 UTC (Saturday and Wednesday 7 PM in a Toronto winter).
8. **After the deploy: try the writes once on the live bot:** one scan submit, one `/gpq`, one character rename from the panel, and one unlink then Restore from the Characters tab's Archived view (decision 35), and, with a throwaway test user, a delete from the Users tab then Restore of its character (decision 39). They were tested without a real database. Send back: "writes OK" or what went wrong.
9. **Clear old chat memory** (decision 37). It clears what Saku remembers from before the update for each member: the summary, the facts and the stored messages. A member who has chatted since the time you give is skipped whole, so it only clears everyone when it runs during the update.
   1. Before the update, on the PC, in `apps/bot`: `pnpm clear-old-chat-memory --before <the time now, with its zone, for example 2026-11-29T10:00:00-05:00>`. This changes nothing: it prints member ids with counts, then totals. Read the list.
   2. Send back: "list OK" or what looks wrong.
   3. At the update: stop the bot, run the same command with the time of that moment and `--apply` added, then start the updated bot. It prints the same list with "cleared" or "skipped" on each line. Safe to run twice.
   4. Run later instead, it skips anyone who has chatted since the update; their older memory then stays until it expires, 30 days after their last message.
10. **Pick on the four rounds in the Saku hub** (https://claude.ai/artifact/94jmRq8VCefFbJ2CP6MMYS): Archived characters, Member dashboard, Small states, Words. Option A on each question is what is built now; nothing changes until you pick.
11. **If an uptime pinger watches the bot's `/health`** and you co-host: point it at the site's address. `/health` is then reachable only inside the container.
12. **Run `pnpm test-chat` on the PC** after the channel log moved out of the prompt (decision 17), private turns were kept out of public replies (decision 9) and replied-to messages got their own fence. It calls the real model and costs a few cents. One flaky case can fail on its own; run it again before calling it broken. Send back the last lines.
13. **Send the pictures** for the embed icon and the dannis images (decision 28): the files themselves (png or webp), in the chat or as a link, with a word on which is which. They are hosted with the webapp; until then the links stay broken.
14. **Cloudflare Tunnel** (decision 13) is one of the HTTPS options in the HTTPS item and is no longer needed for the bot's API when you co-host. Apart (bot on the host, site on Vercel) it is still the fix: [deploy.md](deploy.md#cloudflare-tunnel-in-front-of-the-bots-api); you need a domain on Cloudflare. Send back: "tunnel healthy" and the hostname, then change `BOT_API_URL` on Vercel.
15. **Set up the weekly database snapshot** (decision 26): [backups.md](backups.md). Send back: "first dump made, test restore OK" or what failed.
16. **Check the Gemini key's project is billed** (decision 31), because billed projects are not used for training. Google AI Studio, API keys, find the key of `GEMINI_API_KEY` and its project: does the plan say Paid or Free? (Or Google Cloud console, Billing.) Send back: "billed" or "not billed".
17. **Run gitleaks once on a full clone.** The audit scanned only the last 50 commits. `git clone https://github.com/Hyporos/saku saku-full`, then `gitleaks detect --source saku-full --redact`. Send back: "gitleaks clean" or the rule names and commits (redacted, never the secrets).
18. **Send the role ids for Alliance and Legacy,** so the leave log can stop matching them by name.
19. **Check the design-loop copy matches the plugin.** On the PC, in the repo: `node .claude/skills/design-loop-kit/sync.mjs --check`. Send back its last line.
20. **To run the database tests** (`pnpm test-starboard` and `pnpm --filter bot test-birthdays`), point `MONGO_URI` in the bot's `.env` at a database whose name ends in `-test` (never the live one); they refuse to run otherwise. Send back which passed.
21. **Optional tidy:** `BEE_ROLE_ID`, `OWNER_ID` and `VITE_OWNER_ID` on Vercel are no longer read and can be removed. `SAKU_GUILD_ID` is now read only by the webapp: remove it from the bot host only if the webapp stays on Vercel; co-hosted it must stay in the bot's `.env`.

## Cloud files

Git-ignored files made in a cloud session, published as private artifacts so the PC can pull them: none yet. The Saku hub (https://claude.ai/artifact/94jmRq8VCefFbJ2CP6MMYS) holds the audit, Saku next steps and Hard to read text pages, all answered, and four pick rounds under To pick. The rounds were built in a cloud session's scratch folder: the pages in the hub are the copies that last.

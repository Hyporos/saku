# Reminders

Last updated: 2026-11-28

What waits on Brian or his PC. Agents add a reminder for anything only he can do or check, with exact steps and the result to send back, and remove it once it's done. Tell him once, in one line.

## Reminders

What blocks a deploy first, then what to check right after it, then what waits on a choice or a number from you, then the rest. A push to `main` deploys the site on Vercel, so the first items are cleared before it. Deploy order: the bot before the site, or together; co-hosted they are one start.

The questions in this list (when main moves, the cap numbers, older summaries, the two reset posts and a few more) are also on the **Saku next steps** page in the hub, where they can be answered by tapping: https://claude.ai/artifact/94jmRq8VCefFbJ2CP6MMYS.

1. **Before the deploy: `SESSION_SECRET` is set** wherever the webapp runs: Vercel (the Saku project, Settings, Environment Variables, Production), and the host's variables if you co-host (item 4). The server refuses to start in production without it. If it is missing, add a long random value (for example the output of `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`, run on the PC, never pasted in a chat). The login is a signed cookie (decision 14), so **everyone signed in is signed out once** when this deploys, and again if the value changes. Send back: "SESSION_SECRET set".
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
5. **Put HTTPS in front, then tell Discord the new address.** Pick one front ([deploy.md](deploy.md#https-in-front-of-the-webapp): Sparked Host's reverse proxy, the Cloudflare Tunnel or Cloudflare proxied DNS). Then add `https://<site>/auth/callback` under Redirects in the Discord Developer Portal, OAuth2. Log in as a bee and open a panel tab. Send back: "login works" or the error.
6. **After the deploy: restart the bot,** so the chat and score code, the restore route and the command list are new (`/guildprofile` goes, decision 19). Then look at the slash menu. On the host, also delete the old file `dst-state.json` in the bot's `src/data` folder if it is still there; nothing reads it now. Send back: "guildprofile gone" or what shows.
7. **After the deploy: check the reminder times** (decision 21). Every job runs on Toronto time all year; if the host was on another zone, some posts were hours off before and now come right. The next one is the Monday 8:00 AM Toronto culvert reminder in #saku. Send back: the time it arrived, what the panel's Scheduled Tasks page shows for it (8:00 AM), and the host's time zone if you know it.
8. **After the deploy: try the writes once on the live bot:** one scan submit, one `/gpq`, one character rename from the panel, and one unlink then Restore from the Characters tab's Archived view (decision 35). They were tested without a real database. Send back: "writes OK" or what went wrong.
9. **If an uptime pinger watches the bot's `/health`** and you co-host: point it at the site's address. `/health` is then reachable only inside the container.
10. **Say whether Monster Park and the weekly checklist follow the game's reset.** In summer every reminder post fires an hour earlier than before; for those two that is an hour before the reset: Monster Park (Saturday 19:00 Toronto) and the weekly checklist (Wednesday 19:00). Send back: "keep Toronto time" or "follow the reset" (that needs a UTC zone for those two jobs).
11. **Give the two chat cap numbers** (decision 10): chat turns a member may have a day, and the daily dollar ceiling that pauses chat. Placeholders are in until then: 30 turns and 3 dollars (`apps/bot/src/config/chat.js`). Send back: "N turns, N dollars".
12. **Older chat summaries: clear them or leave them?** Summaries stored before decision 9 may still hold notes from earlier private chats, and public replies can read them; nothing stored was rewritten. Clearing makes Saku forget older summaries and needs a dry run you read first. Send back: "clear" (I send the dry run) or "leave".
13. **Run `pnpm test-chat` on the PC** after the channel log moved out of the prompt (decision 17), private turns were kept out of public replies (decision 9) and replied-to messages got their own fence. It calls the real model and costs a few cents. One flaky case can fail on its own; run it again before calling it broken. Send back the last lines.
14. **Pick the hard-to-read text options** (decision 24): the page is in the Saku hub under To pick, https://claude.ai/artifact/94jmRq8VCefFbJ2CP6MMYS. Nothing changes in the app until you pick.
15. **Send the pictures** for the embed icon and the dannis images (decision 28): the files themselves (png or webp), in the chat or as a link, with a word on which is which. They are hosted with the webapp; until then the links stay broken.
16. **Cloudflare Tunnel** (decision 13) is one of the HTTPS options in item 5 and is no longer needed for the bot's API when you co-host. Apart (bot on the host, site on Vercel) it is still the fix: [deploy.md](deploy.md#cloudflare-tunnel-in-front-of-the-bots-api); you need a domain on Cloudflare. Send back: "tunnel healthy" and the hostname, then change `BOT_API_URL` on Vercel.
17. **Set up the weekly database snapshot** (decision 26): [backups.md](backups.md). Send back: "first dump made, test restore OK" or what failed.
18. **Check the Gemini key's project is billed** (decision 31), because billed projects are not used for training. Google AI Studio, API keys, find the key of `GEMINI_API_KEY` and its project: does the plan say Paid or Free? (Or Google Cloud console, Billing.) Send back: "billed" or "not billed".
19. **Run gitleaks once on a full clone.** The audit scanned only the last 50 commits. `git clone https://github.com/Hyporos/saku saku-full`, then `gitleaks detect --source saku-full --redact`. Send back: "gitleaks clean" or the rule names and commits (redacted, never the secrets).
20. **Send the role ids for Alliance and Legacy,** so the leave log can stop matching them by name.
21. **Check the design-loop copy matches the plugin.** On the PC, in the repo: `node .claude/skills/design-loop-kit/sync.mjs --check`. Send back its last line.
22. **To run the database tests** (`pnpm test-starboard` and `pnpm --filter bot test-birthdays`), point `MONGO_URI` in the bot's `.env` at a database whose name ends in `-test` (never the live one); they refuse to run otherwise. Send back which passed.
23. **Optional tidy:** `BEE_ROLE_ID`, `OWNER_ID` and `VITE_OWNER_ID` on Vercel are no longer read and can be removed. `SAKU_GUILD_ID` is now read only by the webapp: remove it from the bot host only if the webapp stays on Vercel; co-hosted it must stay in the bot's `.env`.

## Cloud files

Git-ignored files made in a cloud session, published as private artifacts so the PC can pull them: none yet. The hard-to-read text pick page and the Saku next steps page are in the Saku hub under To pick (https://claude.ai/artifact/94jmRq8VCefFbJ2CP6MMYS).

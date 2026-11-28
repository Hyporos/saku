# Reminders

Last updated: 2026-11-28

What waits on Brian or his PC. Agents add a reminder for anything only he can do or check, with exact steps and the result to send back, and remove it once it's done. Tell him once, in one line.

## Reminders

Blocks a deploy first, then what to check right after it, then what waits on a choice or a number from you, then the rest. Deploy order: the bot before the site, or together.

1. **Before the deploy: check Vercel has `SESSION_SECRET`.** The webapp's server refuses to start in production without it, and the new site no longer sends the header the old bot used for owner-only actions.
   1. Vercel, the Saku project, Settings, Environment Variables.
   2. Check `SESSION_SECRET` is set for Production. If not, add a long random value (for example the output of `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`, run on the PC, never pasted in a chat).
   3. Know this: the login is now a signed cookie (decision 14), so **everyone signed in to the webapp is signed out once** when it deploys. Changing `SESSION_SECRET` later does the same.
   4. Send back: "SESSION_SECRET set".
2. **Before anything writes: run the week-score dedupe as a dry run and read its list.**
   1. On the PC, in the repo, with the bot's `.env` in place (it reads the live database, and only reads): `pnpm --filter bot dedupe-week-scores`.
   2. Read the two lists: weeks where every copy has the same score (it can remove the extras), and weeks whose copies differ (you settle those by hand in the panel's score editor).
   3. Send back: "dedupe list OK" or what looks wrong. Only after that, `pnpm --filter bot dedupe-week-scores -- --apply` removes the same-score extras. It is safe to run twice.
3. **After the deploy: restart the bot,** so the chat and score code and the command list are new (`/guildprofile` goes, decision 19). Then look at the slash menu. Send back: "guildprofile gone" or what shows. On the host, also delete the old file `dst-state.json` in the bot's `src/data` folder if it is still there; nothing reads it now.
4. **After the deploy: check the reminder times** (decision 21). Every job now runs on Toronto time all year, so in winter nothing moves. If the host was on another zone (UTC, say), some posts were hours off before and now come right.
   1. The next one is the Monday 8:00 AM Toronto culvert reminder in #saku. Note when it arrives, and what the panel's Scheduled Tasks page shows for it (8:00 AM).
   2. Send back: the time it arrived and what the panel showed, plus the host's time zone if you know it.
5. **After the deploy: try the score writes once on the live bot:** one scan submit, one `/gpq` and one character rename from the panel. They were tested without a real database. Send back: "writes OK" or what went wrong.
6. **Say whether Monster Park and the weekly checklist follow the game's reset.** In summer every reminder post now fires an hour earlier than before. For those two that is an hour before the reset: Monster Park (Saturday 19:00 Toronto, "get your EXP coupons") and the weekly checklist (Wednesday 19:00). Before, they fired right at the reset. Send back: "keep Toronto time" or "follow the reset". Following it needs a UTC zone for those two jobs.
7. **Give the two chat cap numbers** (decision 10): how many chat turns a member may have a day, and the daily dollar ceiling that pauses chat. Placeholders are in until then: 30 turns and 3 dollars (`apps/bot/src/config/chat.js`). Send back: "N turns, N dollars".
8. **Run `pnpm test-chat` on the PC** after the channel log moved out of the prompt (decision 17) and private turns were kept out of public replies (decision 9). It calls the real model and costs a few cents. One flaky case can fail on its own; run it again before calling it broken. Send back the last lines.
9. **Send the pictures** for the embed icon and the dannis images (decision 28): the files themselves (png or webp), in the chat or as a link, with a word on which is which. They are hosted with the webapp; until then the links stay broken.
10. **Set up the Cloudflare Tunnel** (decision 13): you need a domain on Cloudflare first. Steps: [deploy.md](deploy.md#cloudflare-tunnel-in-front-of-the-bots-api). Send back: "tunnel healthy" and the hostname, then change `BOT_API_URL` on Vercel. Closing the open port waits on a later code change.
11. **Set up the weekly database snapshot** (decision 26): [deploy.md](deploy.md#weekly-database-snapshot). Send back: "first dump made, test restore OK" or what failed.
12. **Check the Gemini key's project is billed** (decision 31), because billed projects are not used for training. Google AI Studio, API keys, find the key of `GEMINI_API_KEY` and its project: does the plan say Paid or Free? (Or Google Cloud console, Billing, whether that project has a billing account.) Send back: "billed" or "not billed".
13. **After the first push, look at the GitHub Actions tab** (decision 27). It runs the tests, lint and build on every push and pull request, and uses the free plan's minutes. Send back: "CI green" or the failing step.
14. **Pick round for the hard-to-read text** (decision 24): it comes to you as a page; nothing changes in the app until you pick.
15. **Run gitleaks once on a full clone.** The audit scanned only the last 50 commits.
    1. `git clone https://github.com/Hyporos/saku saku-full` (a fresh clone with the whole history).
    2. `gitleaks detect --source saku-full --redact`.
    3. Send back: "gitleaks clean" or the rule names and commits it found (redacted, never the secrets).
16. **Send the role ids for Alliance and Legacy,** so the leave log can stop matching them by name.
17. **Check the design-loop copy matches the plugin.** On the PC, in the repo: `node .claude/skills/design-loop-kit/sync.mjs --check`. Send back its last line.
18. **To run the database tests** (`pnpm test-starboard` and `pnpm --filter bot test-birthdays`), point `MONGO_URI` in the bot's `.env` at a database whose name ends in `-test` (never the live one); they refuse to run otherwise. Send back which passed.
19. **Optional tidy:** `BEE_ROLE_ID`, `OWNER_ID` and `VITE_OWNER_ID` on Vercel and `SAKU_GUILD_ID` on the bot host are no longer read and can be removed. The site still needs its own `SAKU_GUILD_ID`.

## Cloud files

Git-ignored files made in a cloud session, published as private artifacts so the PC can pull them: none yet.

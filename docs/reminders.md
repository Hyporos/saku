# Reminders

Last updated: 2026-11-28

What waits on Brian or his PC. Agents add a reminder for anything only he can do or check, with exact steps and the result to send back, and remove it once it's done. Tell him once, in one line.

## Reminders

1. **Before this branch is deployed: check Vercel has `SESSION_SECRET`,** and deploy the bot before the site or together with it (the new site no longer sends the header the old bot used for owner-only actions). The webapp's server now refuses to start in production without it.
   1. Vercel, the Saku project, Settings, Environment Variables.
   2. Check `SESSION_SECRET` is set for Production. If not, add a long random value (for example the output of `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`, run on the PC, never pasted in a chat).
   3. Send back: "SESSION_SECRET set".
2. **Run the week-score dedupe as a dry run and read its list** before letting it write anything.
   1. On the PC, in the repo, with the bot's `.env` in place (it reads the live database, and only reads): `pnpm --filter bot dedupe-week-scores`.
   2. Read the two lists: weeks where every copy has the same score (it can remove the extras), and weeks whose copies differ (you settle those by hand in the panel's score editor).
   3. Send back: "dedupe list OK" or what looks wrong. Only after that, `pnpm --filter bot dedupe-week-scores -- --apply` removes the same-score extras. It is safe to run twice.
3. **Run `pnpm test-chat` on the PC after the chat file split.** It calls the real model and costs a little credit. One flaky case can fail on its own; run it again before calling it broken. Send back the last lines.
4. **Run gitleaks once on a full clone.** The audit scanned only the last 50 commits.
   1. `git clone https://github.com/Hyporos/saku saku-full` (a fresh clone with the whole history).
   2. `gitleaks detect --source saku-full --redact`.
   3. Send back: "gitleaks clean" or the rule names and commits it found (redacted, never the secrets).
5. **Check the design-loop copy matches the plugin.** On the PC, in the repo: `node .claude/skills/design-loop-kit/sync.mjs --check`. Send back its last line.
6. **To run the database tests** (`pnpm test-starboard` and `pnpm --filter bot test-birthdays`), point `MONGO_URI` in the bot's `.env` at a database whose name ends in `-test` (never the live one); they refuse to run otherwise. Send back which passed.
7. **After the deploy, try the score writes once on the live bot:** one scan submit, one `/gpq` and one character rename from the panel. They were tested without a real database. Send back: "writes OK" or what went wrong.
8. **Send the role ids for Alliance and Legacy,** so the leave log can stop matching them by name.
9. **Optional tidy:** `BEE_ROLE_ID`, `OWNER_ID` and `VITE_OWNER_ID` on Vercel and `SAKU_GUILD_ID` on the bot host are no longer read and can be removed. The site still needs its own `SAKU_GUILD_ID`.

## Cloud files

Git-ignored files made in a cloud session, published as private artifacts so the PC can pull them: none yet.

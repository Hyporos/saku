# Reminders

Last updated: 2026-11-28

What waits on Brian or his PC. Agents add a reminder for anything only he can do or check, with exact steps and the result to send back, and remove it once it's done. Tell him once, in one line.

## Reminders

1. **Before this branch is deployed: check Vercel has `SESSION_SECRET`.** The webapp's server now refuses to start in production without it.
   1. Vercel, the Saku project, Settings, Environment Variables.
   2. Check `SESSION_SECRET` is set for Production. If not, add a long random value (for example the output of `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`, run on the PC, never pasted in a chat).
   3. Send back: "SESSION_SECRET set".
2. **Run the week-score dedupe script as a dry run and read its list** before letting it write anything.
   1. On the PC, in the repo, with the bot's `.env` in place: run the script without its write flag (the dry run is the default). Its name and flag are in the handoff once the branch is merged.
   2. Read the weeks and names it would change.
   3. Send back: "dedupe list OK" or what looks wrong.
3. **Run `pnpm test-chat` on the PC after the chat file split.** It calls the real model and costs a little credit. One flaky case can fail on its own; run it again before calling it broken. Send back the last lines.
4. **Run gitleaks once on a full clone.** The audit scanned only the last 50 commits.
   1. `git clone https://github.com/Hyporos/saku saku-full` (a fresh clone with the whole history).
   2. `gitleaks detect --source saku-full --redact`.
   3. Send back: "gitleaks clean" or the rule names and commits it found (redacted, never the secrets).
5. **Check the design-loop copy matches the plugin.** On the PC, in the repo: `node .claude/skills/design-loop-kit/sync.mjs --check`. Send back its last line.
6. **To run the database tests**, point `MONGO_URI` at a database whose name ends in `-test` (never the live one), then run them. Send back which passed.

## Cloud files

Git-ignored files made in a cloud session, published as private artifacts so the PC can pull them: none yet.

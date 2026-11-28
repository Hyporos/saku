---
paths:
  - "apps/bot/src/commands/**"
---
# Bot commands
Before changing a command, read `apps/bot/ARCHITECTURE.md` section "Command access tiers" and `docs/bot.md` sections "Writing a command" and "`/help` matches every command". The change is not done until `apps/bot/src/commands/utility/help.js` and the `[BEE]` / `[OWNER]` tags match; `node apps/bot/tests/permissions.js` checks the tags.

# Saku bot

Last updated: 2026-12-02

A Discord bot for Saku's guild. Members use `/culvert profile` and `/culvert graph` for character and culvert score stats, `/culvert rankings` for the guild leaderboard, and fun ones like `/roll`; `/help` lists every command by category. Bees scan and submit weekly scores from a screenshot, manage members and characters, and see what members don't.

- How it is laid out and why: [ARCHITECTURE.md](ARCHITECTURE.md). Writing commands, `/help`, schemas and jobs: [docs/bot.md](../../docs/bot.md).
- The rules: [AGENTS.md](../../AGENTS.md).
- Env vars: `.env.example` next to this file (copy it to `.env`); what each is for: [docs/deploy.md](../../docs/deploy.md#environment-variables).

## Running it

```
pnpm bot               # start the bot (from the repo root)
pnpm deploy-commands   # register slash commands without starting it
```

## Tests

```
pnpm test              # the bot's tests that need no database or API key
pnpm test-chat         # live model behaviour: calls the real API and costs credits, ask Brian first
```

The single suites (`pnpm test-symbols`, `test-api`, `test-permissions`, `test-scan-match`, `test-chat-modules`, `test-canvas` and the rest) are in `package.json`; what each guards is in [ARCHITECTURE.md](ARCHITECTURE.md#testing).

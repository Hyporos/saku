# Saku

Last updated: 2026-11-28

The Discord bot and admin panel for Saku, a MapleStory guild: weekly culvert scores read off screenshots, rankings and graphs, levels, birthdays, a starboard, Saku's AI chat and scheduled reminders.

| App | What it is |
|---|---|
| [apps/bot](apps/bot/README.md) | The Discord bot and the API the panel uses |
| [apps/webapp](apps/webapp/README.md) | The admin panel for bees and a dashboard for members, with its Discord login |

## Commands

```
pnpm i                 # install (pnpm only)
pnpm bot               # start the bot
pnpm webapp            # start the panel locally (Vite on 5173, auth server on 8000)
pnpm deploy-commands   # register slash commands (the bot also does this on start)
pnpm check             # every check: bot tests, panel lint, build and tests, docs:check
```

Env vars: `apps/bot/.env.example` and `apps/webapp/.env.example` (names only). Hosting: [docs/deploy.md](docs/deploy.md).

## Docs

Rules for anyone changing the repo, people or agents: [AGENTS.md](AGENTS.md). Every other doc: [docs/README.md](docs/README.md).

# Deploy

Last updated: 2026-11-28

Where Saku runs, what each part needs, and what is not written down yet. Changing a portal, panel or Vercel setting is Brian's call (AGENTS.md, When to stop and ask).

## The bot (`apps/bot`)

- Runs on a game-server style panel host (a Pterodactyl-like container: `scheduling/health.js` reads crash reports from `/home/container/.apollo/crashes`).
- Start command: `pnpm bot` from the repo root (or `node src/index.js` in `apps/bot`). On start it connects to MongoDB, logs in to Discord, registers every slash command globally and serves its API on `PORT` (default 25637).
- Restart after every deploy: that is also what picks up new or changed slash commands. `pnpm deploy-commands` registers them without starting the bot.
- `apps/bot/backups/` (a roster copy written each time a week is finalized from the panel) and `src/data/` (runtime state such as `dst-state.json`) live on the host, not in git.

## The webapp (`apps/webapp`)

- On Vercel. The build is `tsc && vite build` (`pnpm webapp:build` from the root).
- `apps/webapp/vercel.json` rewrites `/auth/*` and `/bot/*` to `api/index.js`, which serves the Express app in `src/server.js` as a function. Everything else is the built frontend.
- `/auth/*` is the Discord login; `/bot/*` is forwarded to the bot's API (`BOT_API_URL`) with the shared secret added, for signed-in people only and bees on admin paths ([webapp.md](webapp.md#how-it-fits-together)). The bot's `GET /health` is open for an uptime pinger.
- Locally, `pnpm webapp` runs Vite on 5173 and the auth server on 8000; the auth server forwards `/bot/*` to `LOCAL_BOT_API_URL`.

## Discord Developer Portal

One application serves both: the bot calls its id `CLIENT_ID`, the webapp `DISCORD_CLIENT_ID`.

- **Bot, Privileged Gateway Intents:** Server Members and Message Content must stay on, or the bot fails to start with "disallowed intents". Under 100 servers no review is needed. Why each is needed: [privacy.md](privacy.md#discords-privileged-intents).
- **OAuth2:** the bot is invited with the `bot` and `applications.commands` scopes. The webapp's login asks for `identify` and `guilds.members.read`, and its redirect (`DISCORD_REDIRECT_URI`, the `/auth/callback` URL) must be listed under Redirects.

## Environment variables

Names and a line each are in `apps/bot/.env.example` and `apps/webapp/.env.example`; `docs:check` keeps them in step with the code. Never values here.

| App | Variable | For | If missing |
|---|---|---|---|
| bot | `DISCORD_TOKEN` | Logging in, registering commands | Won't start |
| bot | `CLIENT_ID` | `pnpm deploy-commands` | Registering fails |
| bot | `MONGO_URI` | The database | Every command that reads data fails |
| bot | `ADMIN_API_SECRET` | The API's shared secret | The API refuses every call |
| bot | `PORT` | API port | 25637 |
| bot | `ANTHROPIC_API_KEY` | Chat and the screenshot reader (read by the SDK) | Chat and scans fail |
| bot | `GEMINI_API_KEY` | Fallback while the Anthropic credits are out | An empty balance shows as an error |
| bot | `SAKU_CHAT_MODEL`, `SAKU_THINKING_LEVEL`, `SAKU_CHAT_DEBUG` | Chat model, effort, debug logging | Defaults |
| webapp | `SESSION_SECRET` | Signs the login cookie | The server refuses to start in production |
| webapp | `DISCORD_CLIENT_ID`, `DISCORD_CLIENT_SECRET`, `DISCORD_REDIRECT_URI` | Discord login | Login fails |
| webapp | `SAKU_GUILD_ID` | Reading the signed-in person's roles | Login fails |
| webapp | `ADMIN_API_SECRET` | Sent on every bot API call; same value as the bot's | Every panel call fails |
| webapp | `BOT_API_URL` | The bot's API in production | Panel calls answer 503 |
| webapp | `LOCAL_BOT_API_URL` | The bot's API in local dev | Falls back to a default |
| webapp | `WEB_ORIGIN` | The site's origin for CORS and the login redirect | Worked out from the request (a warning is logged in production) |
| webapp | `VITE_BOT_API_URL` | Where the frontend sends API calls | Same origin |
| webapp | `PORT` | Auth server port in local dev | 8000 |

Vercel sets `VERCEL` and `NODE_ENV` itself.

## Not written down yet (for Brian)

1. The panel host: provider, Node version, how a deploy reaches it (git pull, upload, panel button) and who can restart it.
2. Which MongoDB (Atlas or other), which plan, and whether it has backups.
3. The Vercel project name, its domains, and which env vars are set there.
4. Whether the bot's API port is open to the internet or only to Vercel (an [open decision](decisions.md#open-decisions) covers putting TLS in front).
5. The Node version both apps are tested on: neither `package.json` has an `engines` field and there is no `.nvmrc`.

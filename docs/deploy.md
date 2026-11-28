# Deploy

Last updated: 2026-11-28

Where Saku runs, what each part needs, and what is not written down yet. Changing a portal, panel or Vercel setting is Brian's call (AGENTS.md, When to stop and ask).

## The bot (`apps/bot`)

- Runs on a game-server style panel host (a Pterodactyl-like container: `scheduling/health.js` reads crash reports from `/home/container/.apollo/crashes`).
- Start command: `pnpm bot` from the repo root (or `node src/index.js` in `apps/bot`). On start it connects to MongoDB, logs in to Discord, registers every slash command globally and serves its API on `PORT` (default 25637).
- Restart after every deploy: that is also what picks up new or changed slash commands. `pnpm deploy-commands` registers them without starting the bot.
- `apps/bot/backups/` (a roster copy written each time a week is finalized from the panel; the last 10 are kept and older ones removed, decision 26) and `src/data/` (runtime state such as `dst-state.json`) live on the host, not in git.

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

## Cloudflare Tunnel in front of the bot's API

Decision 13. Today the API (port 25637, `0.0.0.0`) is plain HTTP on a public port, so the shared secret and the roster cross the internet readable. A tunnel makes the bot dial out to Cloudflare, and the site reaches it at an https address. Source for every command and menu name here: Cloudflare's [Set up Cloudflare Tunnel](https://developers.cloudflare.com/tunnel/get-started/) and [cloudflared downloads](https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/) pages, read 2026-11-28.

**You need a domain added to Cloudflare first** (Cloudflare's page lists it as a requirement for publishing an app), plus a free Cloudflare account. The host must be able to reach Cloudflare on port 7844 (outbound).

### 1. Make the tunnel (both cases)

1. Cloudflare dashboard, Networking, Tunnels, Create Tunnel, name it (for example `saku-bot`), Create Tunnel.
2. Under Setup Environment pick the host's operating system and architecture. Copy the **token** from the command shown (the long value after `--token` or after `service install`). It is a secret: never paste it in a chat or a file in the repo.
3. Under Routes, Add route, Published application. Hostname: a subdomain (for example `saku-bot`) on your domain. Service URL: `http://localhost:25637`. Add route. Cloudflare creates the DNS record.

### 2a. The panel host (a container without root)

Not confirmed: whether your panel allows downloading a file and running a second process. Cloudflare's docs only show installing as a system service, which needs root, so this part is my adaptation, not a documented path.

1. Download the binary into the bot's folder from Cloudflare's releases (names from the downloads page): `cloudflared-linux-amd64` or `cloudflared-linux-arm64`, from `https://github.com/cloudflare/cloudflared/releases/latest/download/<name>`. Rename it `cloudflared` and make it executable (`chmod +x cloudflared`). Keep it out of git.
2. Run it with the token: `./cloudflared tunnel --no-autoupdate run --token <TUNNEL_TOKEN>` (the `tunnel --no-autoupdate run --token` form is from Cloudflare's Docker example; the binary takes the same arguments).
3. To start it with the bot, change the panel's start command so both start, for example `./cloudflared tunnel --no-autoupdate run --token $TUNNEL_TOKEN & pnpm bot`, and put `TUNNEL_TOKEN` in the panel's variables (never in the repo). Not confirmed: that the panel's start command accepts `&` and passes variables like this; if it does not, a small shell script that starts both is the fallback.
4. `localhost` works as the Service URL because cloudflared runs in the same container as the bot. If it ever runs elsewhere, use the bot's address instead.

### 2b. A VPS with root

1. Install `cloudflared` from Cloudflare's package repository (its downloads page links to it; I did not see the commands, so use the ones on that page).
2. `sudo cloudflared service install <TUNNEL_TOKEN>` (Cloudflare's Linux command). It starts on boot.

### 3. Check, then switch the site

1. Cloudflare, Tunnels: the tunnel shows `Healthy`.
2. From any machine: `curl https://<your hostname>/health` should answer (the bot's `GET /health` is open). If the tunnel is healthy and this fails, check the bot answers on `http://localhost:25637/health` from the host itself.
3. Vercel, the Saku project, Settings, Environment Variables: set `BOT_API_URL` to `https://<your hostname>` (no trailing slash) for Production and redeploy the site. Then try a panel page.
4. Later, once the site works through the tunnel, the bot should listen on localhost only so the open port is closed. That is a code change (`apps/bot/src/index.js` listens on `0.0.0.0` today) and **is not done yet**: do not close the port at the host until it is.

## Weekly database snapshot

Decision 26. What the repo can say about where the database lives: nothing certain. `MONGO_URI` is a secret and is never read by agents, and this doc does not know the provider. Look at the start of your own `MONGO_URI` (on your PC only, never in a chat): `mongodb+srv://` is the form Atlas gives; if so, the steps below fit. Anything else, only the mongodump part applies.

**What Atlas backs up** (MongoDB's [backup page](https://www.mongodb.com/docs/atlas/backup-restore-cluster/), read 2026-11-28):

- Free (M0): no scheduled backup. An optional, billed "Free Cluster Backup" exists only as a private preview and may not be offered to you.
- Flex: automatic daily snapshots, each kept up to eight days. That is short, so the weekly dump below is still worth keeping.
- Dedicated (M10 and up): Cloud Backup with a policy you set.
- `mongodump` run outside Atlas is not scheduled, stored or kept by Atlas: you do all of that.

The roster dumps (`apps/bot/backups/`) are pruned to the last 10 by the bot (built, decision 26); they are copies of the culvert rows only, on the bot's host, so they are not a database backup.

### A weekly dump on your PC

Not confirmed: Atlas's network rules for your PC (Atlas normally needs your PC's IP on its access list: Atlas, Network Access, Add IP Address) and the exact menus of Windows Task Scheduler; check both when you set it up.

1. Install the MongoDB Database Tools on the PC (mongodump and mongorestore are a separate download from MongoDB's site).
2. Put the connection string in a user environment variable named `MONGO_URI_BACKUP` on the PC (never in a file in the repo, never in a chat).
3. Make a folder for the dumps (for example `D:\saku-backups`) and a small script outside the repo that runs:
   `mongodump --uri="$env:MONGO_URI_BACKUP" --archive="D:\saku-backups\saku-$(Get-Date -Format yyyy-MM-dd).archive" --gzip`
   (`--uri`, `--archive` and `--gzip` are from MongoDB's mongodump page; it dumps every database in the connection string's cluster unless you add `--db=<name>`.)
4. Schedule the script weekly with Windows Task Scheduler (Create Basic Task, Weekly). Delete old archives yourself now and then; nothing prunes that folder.

### Restore, and the first test

A restore into the live database overwrites it: do the test below first, and only restore live deliberately.

1. Test restore into a database whose name ends in `-test`, so the live one is untouched. With `<db>` as your live database's name (the name in the dump, shown when mongodump runs):
   `mongorestore --uri="$env:MONGO_URI_BACKUP" --archive="D:\saku-backups\<file>.archive" --gzip --nsInclude="<db>.*" --nsFrom="<db>.*" --nsTo="<db>-test.*"`
   (`--archive`, `--gzip`, `--nsInclude`, `--nsFrom` and `--nsTo` are from MongoDB's mongorestore page; I did not see this exact combination run, so read the first lines of its output and check the collection counts in the `-test` database.)
2. Point `MONGO_URI` for the database tests at that `-test` database if you want ([reminders.md](reminders.md#reminders) 6 explains).
3. Real restore: the same command without `--nsFrom`/`--nsTo`, only after checking the test.

## Not written down yet (for Brian)

1. The panel host: provider, Node version, how a deploy reaches it (git pull, upload, panel button) and who can restart it.
2. Which MongoDB (Atlas or other) and which plan. Backups: see [Weekly database snapshot](#weekly-database-snapshot).
3. The Vercel project name, its domains, and which env vars are set there.
4. Whether the bot's API port is open to the internet or only to Vercel. Decision 13 puts a Cloudflare Tunnel in front ([below](#cloudflare-tunnel-in-front-of-the-bots-api)).
5. The Node version both apps are tested on: neither `package.json` has an `engines` field and there is no `.nvmrc`.

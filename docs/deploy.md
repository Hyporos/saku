# Deploy

Last updated: 2026-12-03

The same repo runs two ways, chosen by one variable, `SERVE_WEBAPP`:

1. **Together on Sparked Host** (`SERVE_WEBAPP=1`): one start runs the bot and serves the webapp from the same process.
2. **Apart** (unset, as until now): the bot on Sparked Host, the webapp on Vercel. Nothing changes when the variable is off.

Changing a panel, portal, DNS or Vercel setting is Brian's call (AGENTS.md, When to stop and ask). **Not confirmed** means it could not be checked from here: check it on the panel first.

## What Sparked Host offers

From Sparked Host's own pages, read 2026-11-28. The bot runs on their Apollo panel (a Pterodactyl-style container).

- **Node.js 12 to 26**, plans from 512 MB to 7 GB of memory ([Discord bot hosting page](https://sparkedhost.com/discord-bot-hosting)).
- **Startup tab:** the file to run (for example `index.js`) and a Node Packages field; Apollo installs what `package.json` lists by itself ([host a JavaScript bot](https://help.sparkedhost.com/en/article/how-to-host-a-javascript-discord-bot-1ebwnh2), [migrate from Replit](https://help.sparkedhost.com/en/article/how-to-migrate-your-discord-bot-from-replit-to-sparked-host-q0ipaq)). Its Git options (repo address, username, token) work with Settings, Reinstall server ([pull from GitHub](https://help.sparkedhost.com/en/article/how-to-pull-a-bot-file-from-a-github-repository-p71z2e)).
- **Variables tab:** "Create Variables" adds environment variables (migrate article).
- **A web server is allowed:** their own guide runs Express on bot hosting, listening on `SERVER_PORT`, "the port that is assigned as Primary" ([Express on bot hosting](https://help.sparkedhost.com/en/article/how-to-host-a-express-web-server-on-discord-bot-hosting-1ts9blx)).
- **More ports:** the Network page creates an allocation ([port forwarding](https://help.sparkedhost.com/en/article/how-to-forward-ports-for-a-minecraft-server-1wwng49)). Co-hosting needs only the primary port.
- **A domain for a port:** Network, the anchor icon on a port, then your own domain or one of their free subdomains ([reverse proxy](https://help.sparkedhost.com/en/article/how-to-create-a-reverse-proxy-126blpo)). There is also a Subdomains tab ([subdomain](https://help.sparkedhost.com/en/article/how-to-make-a-subdomain-for-minecraft-server-cq0uyi)). Both articles are written for Minecraft.

**Not confirmed:** whether the start can be any command or only a file Node runs; whether the panel sets `SERVER_PORT` itself; whether the reverse proxy and Subdomains exist on bot plans, and whether the proxy gives HTTPS; how many ports your plan has; Brian's plan and its memory. Nothing below depends on them.

## Together on Sparked Host

### How it works

- With `SERVE_WEBAPP=1` the bot imports the webapp's server (`apps/webapp/src/server.js`) into its own process (`apps/bot/src/hosting.js`): one process, less memory, one set of variables.
- The **webapp** listens on every address on `SERVER_PORT` (default 8000): `/auth/*`, `/bot/*`, and the built frontend from `apps/webapp/dist`, with `index.html` for its pages. Files under `assets/` keep for a year (their names change with each build); `index.html` is never cached.
- The **bot's API** listens on `127.0.0.1` on `PORT` (default 25637), and the webapp's proxy reaches it there. **This settles decision 13's problem without a tunnel:** the API has no public port, so the secret and the roster no longer cross the internet as plain HTTP. What needs HTTPS in front now is the webapp's port ([HTTPS](#https-in-front-of-the-webapp)).
- `PORT` and `SERVER_PORT` must differ: if the primary port is 25637, set `PORT=25638` (inside the container it needs no allocation). The bot refuses a clash and says so.
- The start stops at once, saying why, if `apps/webapp/dist` is missing (it names `pnpm host:build`) or `SESSION_SECRET` is not set.
- The webapp runs as production (`NODE_ENV` is set if unset): secure cookies, `SESSION_SECRET` required. CORS is same origin; set `WEB_ORIGIN` for the login redirects.
- An error in a webapp request is answered and logged; it does not stop the bot. Running out of memory stops both. A restart closes both listeners.
- The bot's `GET /health` is inside the container too: point an uptime pinger at the site's address.

### Variables

Everything goes in one place: the bot's `.env`, or the panel's Variables tab. The bot reads `.env` from the folder it starts in: `apps/bot/.env` with `pnpm bot` or `pnpm host:start`. **Not confirmed:** which folder the panel starts in today; if it runs a file directly, `.env` is read from `/home/container`.

Add these to what the bot already has:

| Variable | Value |
|---|---|
| `SERVE_WEBAPP` | `1` (not needed when the start is `scripts/host-start.js`, which sets it) |
| `SERVER_PORT` | The panel's primary port, if the panel does not set it |
| `PORT` | Another free number if the primary port is 25637, for example `25638` |
| `SESSION_SECRET` | Long and random |
| `DISCORD_CLIENT_ID` | The same value as the bot's `CLIENT_ID` |
| `DISCORD_CLIENT_SECRET` | From the Developer Portal, OAuth2 |
| `DISCORD_REDIRECT_URI` | `https://<site address>/auth/callback` |
| `SAKU_GUILD_ID` | The Saku guild id (the webapp reads it; the bot does not) |
| `WEB_ORIGIN` | `https://<site address>` (no trailing slash) |

`ADMIN_API_SECRET` is already there and serves both. Leave out `BOT_API_URL`, `LOCAL_BOT_API_URL` and `VITE_BOT_API_URL`: the proxy is given the localhost address, and the frontend calls its own address.

### First time on the panel

**Not confirmed:** on Pterodactyl-style panels the console talks to the running program, not a shell. Where a step says to run a command on the host, set the start to that command once, start, wait for it to finish, then set the start back; or do it on the PC and upload.

1. Get the code onto the host the way it gets there today.
2. Install the packages from the repo root (`pnpm install`). **Not confirmed:** how the panel installs a pnpm workspace today.
3. Build the frontend: `pnpm host:build`, or on the PC and upload ([Building the frontend](#building-the-frontend)).
4. Add the variables above.
5. Start: set the file to run to `scripts/host-start.js` (the bot with the webapp, run from `apps/bot`), or the command `pnpm host:start` if the panel takes one. Today's start plus `SERVE_WEBAPP=1` also works.
6. Console: `Server Started at 127.0.0.1:<PORT>` and `Webapp served on port <SERVER_PORT>`.
7. Put HTTPS in front ([below](#https-in-front-of-the-webapp)), then add `https://<site address>/auth/callback` under Redirects in the Discord Developer Portal, OAuth2. The Vercel one can stay until Vercel is retired.
8. Open the site, log in as a bee, open a panel tab.

### Updating after a push

1. Bring the new code over, as today.
2. `pnpm install` if packages changed.
3. `pnpm host:build` whenever `apps/webapp` changed (or upload a fresh `apps/webapp/dist`).
4. Restart from the panel.

### Building the frontend

`pnpm host:build` runs only `vite build` (the type check runs in `pnpm check` and on GitHub). Measured 2026-11-28 (Node 22, Linux): `vite build` peaks at about 480 MB, fails with the heap capped at 256 MB and passes at 384 MB; `tsc` peaks at about 390 MB. A 512 MB plan cannot build; 1 GB likely can with the bot stopped. **Not confirmed:** what the running bot uses.

If the build runs out of memory on the host:

1. **Build on the PC and upload:** `pnpm host:build`, then upload the whole `apps/webapp/dist` folder to the same place on the host (File Manager or SFTP), replacing the old one, and restart.
2. **Have GitHub build it:** the `check` workflow in `.github/workflows` already builds the webapp on every push; one more step (`actions/upload-artifact` with `apps/webapp/dist`) would make it downloadable from the Actions tab, to upload as in 1. Not set up; it uses free plan minutes.

### HTTPS in front of the webapp

Login needs HTTPS: the session cookie is secure-only. The host gives an address and a port, plain HTTP. Three fronts can work:

| Front | Needs | Notes |
|---|---|---|
| **Sparked Host's reverse proxy** | Network, anchor icon on the primary port, your domain or their free subdomain | Simplest. **Not confirmed:** on bot plans, gives HTTPS, passes the visitor's address |
| **Cloudflare Tunnel in the container** | A domain on Cloudflare, and the panel running a second program | Encrypted all the way; the port need not be public. Steps: the [tunnel section](#cloudflare-tunnel-in-front-of-the-bots-api), with Service URL `http://localhost:<SERVER_PORT>` |
| **Cloudflare proxied DNS with an Origin Rule** | A domain on Cloudflare | Nothing runs on the host. Cloudflare to the host is plain HTTP |

The Cloudflare DNS steps (from Cloudflare's [Origin Rules](https://developers.cloudflare.com/rules/origin-rules/) and [Flexible mode](https://developers.cloudflare.com/ssl/origin-configuration/ssl-modes/flexible/) pages; Origin Rules can change the port on every plan, 10 rules on Free):

1. DNS: an `A` record for a subdomain (for example `saku`) to the host's IP, proxied (orange cloud).
2. Rules, Origin Rules: when the hostname equals that subdomain, override the destination port to the primary port.
3. SSL/TLS: Flexible, because the host speaks plain HTTP. Cloudflare advises against Flexible for logins: the session cookie crosses the Cloudflare-to-host leg unencrypted, and someone who calls the IP and port directly skips Cloudflare.

### Putting the domain on Cloudflare

sakubot.com is Brian's but not on Cloudflare (decision 41), so either front that needs Cloudflare starts here. It is free; the Free plan has the full setup. Steps from Cloudflare's [add a site](https://developers.cloudflare.com/dns/zone-setups/full-setup/setup/) and [update your nameservers](https://developers.cloudflare.com/dns/nameservers/update-nameservers/) pages, read 2026-11-28:

1. Cloudflare dashboard, Domains, Onboard a domain, type the root domain, Continue, pick the Free plan.
2. Cloudflare scans for existing records, and can miss some. On the DNS Records page check the apex and subdomain records, and **any mail records (MX, and the TXT records for SPF, DKIM and DMARC)**; copy over by hand what the scan missed. Wrong records break the site or mail once the nameservers change.
3. Turn DNSSEC off at the registrar if it is on.
4. Cloudflare shows two nameservers (the zone's Overview page). At the registrar, remove the existing nameservers and add those two exactly. The registrar's own help page says where; Cloudflare lists guides for common ones. If the domain was bought through a reseller, change it there.
5. Wait; Cloudflare's page says up to 24 hours. The domain is active when its status shows Active on the Domains page and Cloudflare sends an email.

Then use the [proxied DNS front](#https-in-front-of-the-webapp) above, or the [tunnel](#cloudflare-tunnel-in-front-of-the-bots-api). The alternative that avoids all this is Sparked Host's own reverse proxy, if the panel has one on the bot plan.

**What I would use:** Sparked Host's reverse proxy, if the panel offers it on the bot and it gives an https address. Otherwise the Cloudflare Tunnel (every leg encrypted, decision 13's reason), if the panel can run it beside the bot. The Origin Rule is the fallback that needs nothing on the host.

The webapp trusts one proxy (`trust proxy` 1 in `apps/webapp/src/server.js`), so its per-address limit on `/auth` reads the visitor from the last `X-Forwarded-For` entry. Each front above is one hop, and Cloudflare adds the visitor's address last. A front that sends no `X-Forwarded-For` puts every visitor under one shared limit. Someone who reaches the port directly, without the front, can fake that header and so dodge the `/auth` limit; login itself still needs HTTPS. Once the front is chosen this is closed for good ([backlog](backlog.md)).

## Apart: the bot on the host, the webapp on Vercel

- **The bot:** `pnpm bot` from the repo root (or `node src/index.js` in `apps/bot`). It connects to MongoDB, logs in to Discord, registers every slash command globally and serves its API on every address on `PORT` (default 25637).
- **The webapp** on Vercel, built with `pnpm webapp:build`. `apps/webapp/vercel.json` sends `/auth/*` and `/bot/*` to `api/index.js`, which serves the Express app in `src/server.js` as a function; Vercel serves the built frontend itself. `/bot/*` goes to the bot's API at `BOT_API_URL` with the shared secret added ([webapp.md](webapp.md#how-it-fits-together)). The bot's `GET /health` is open for an uptime pinger.
- Here the API is plain HTTP on a public port; decision 13's tunnel below is the fix for this way.
- Locally, `pnpm webapp` runs Vite on 5173 and the auth server on 8000, forwarding `/bot/*` to `LOCAL_BOT_API_URL`.

## Both ways

- Restart the bot after every deploy: that is also what picks up new or changed slash commands. `pnpm deploy-commands` registers them without starting the bot.
- `apps/bot/backups/` (a roster copy written each time a week is finalized from the panel; the last 10 are kept, decision 26) and `src/data/` (runtime state) live on the host, not in git.

## Discord Developer Portal

One application serves both: the bot calls its id `CLIENT_ID`, the webapp `DISCORD_CLIENT_ID`.

- **Bot, Privileged Gateway Intents:** Server Members and Message Content must stay on, or the bot fails to start with "disallowed intents". Under 100 servers no review is needed. Why each is needed: [privacy.md](privacy.md#discords-privileged-intents).
- **OAuth2:** the bot is invited with the `bot` and `applications.commands` scopes. The webapp's login asks for `identify` and `guilds.members.read`, and its redirect (`DISCORD_REDIRECT_URI`, the `/auth/callback` URL) must be listed under Redirects. Moving the site to a new address means adding the new one there.

## Environment variables

Names and a line each are in `apps/bot/.env.example` and `apps/webapp/.env.example`; `docs:check` keeps them in step with the code. Never values here. Together on the host, the webapp's variables go in the bot's `.env` ([Variables](#variables)).

| App | Variable | For | If missing |
|---|---|---|---|
| bot | `DISCORD_TOKEN` | Logging in, registering commands | Won't start |
| bot | `CLIENT_ID` | `pnpm deploy-commands` | Registering fails |
| bot | `MONGO_URI` | The database | Won't start |
| bot | `ADMIN_API_SECRET` | The API's shared secret | The API refuses every call |
| bot | `PORT` | API port | 25637 |
| bot | `SERVE_WEBAPP` | `1` serves the webapp from the bot's process, API on localhost | Off: the bot alone |
| bot | `SERVER_PORT` | The webapp's public port when `SERVE_WEBAPP` is on | 8000 |
| bot | `ANTHROPIC_API_KEY` | Chat and the screenshot reader (read by the SDK) | Chat and scans fail |
| bot | `ANTHROPIC_WORKSPACE_ID` | Sent as the `anthropic-workspace-id` header, needed when the key is not scoped to one workspace | With such a key every request fails: chat says "Saku's brain short-circuited" and scans fail |
| bot | `GEMINI_API_KEY` | Fallback while the Anthropic credits are out | An empty balance shows as an error |
| bot | `LOG_LEVEL` | Lowest console log level printed: `debug`, `info`, `warn`, `error` or `silent` | `info` |
| bot | `SAKU_CHAT_MODEL`, `SAKU_THINKING_LEVEL`, `SAKU_CHAT_DEBUG` | Chat model, effort, debug logging | Defaults |
| webapp | `SESSION_SECRET` | Signs the login cookie | Refuses to start in production |
| webapp | `DISCORD_CLIENT_ID`, `DISCORD_CLIENT_SECRET`, `DISCORD_REDIRECT_URI` | Discord login | Login fails |
| webapp | `SAKU_GUILD_ID` | Reading the signed-in person's roles | Login fails |
| webapp | `ADMIN_API_SECRET` | Sent on every bot API call; same value as the bot's | Every panel call fails |
| webapp | `BOT_API_URL` | The bot's API, on Vercel only | Panel calls answer 503 |
| webapp | `LOCAL_BOT_API_URL` | The bot's API in local dev | Falls back to a default |
| webapp | `WEB_ORIGIN` | The site's origin for CORS and the login redirect | Worked out from the request (a warning is logged in production) |
| webapp | `VITE_BOT_API_URL` | Where the frontend sends API calls (read at build time) | Same origin |
| webapp | `PORT` | Auth server port in local dev | 8000 |

Vercel sets `VERCEL` and `NODE_ENV` itself; together on the host the bot sets `NODE_ENV`.

## Cloudflare Tunnel in front of the bot's API

Decision 13, for running apart, where the API is plain HTTP on a public port. The bot dials out to Cloudflare and the site reaches it at an https address. Together on the host the API needs no tunnel; the same steps can front the webapp instead (Service URL `http://localhost:<SERVER_PORT>`). Source for every command and menu name here: Cloudflare's [Set up Cloudflare Tunnel](https://developers.cloudflare.com/tunnel/get-started/) and [cloudflared downloads](https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/) pages, read 2026-11-28.

**You need a domain added to Cloudflare first,** plus a free Cloudflare account. The host must reach Cloudflare on port 7844 (outbound).

### 1. Make the tunnel (both cases)

1. Cloudflare dashboard, Networking, Tunnels, Create Tunnel, name it (for example `saku-bot`), Create Tunnel.
2. Under Setup Environment pick the host's system and architecture. Copy the **token** from the command shown (the long value after `--token` or `service install`). It is a secret: never in a chat or a repo file.
3. Under Routes, Add route, Published application. Hostname: a subdomain (for example `saku-bot`) on your domain. Service URL: `http://localhost:25637` (together on the host: `http://localhost:<SERVER_PORT>`, the webapp). Add route. Cloudflare creates the DNS record.

### 2a. The panel host (a container without root)

**Not confirmed:** whether your panel allows downloading a file and running a second process. Cloudflare documents only a system service (needs root), so this part is an adaptation.

1. Download the binary into the bot's folder from Cloudflare's releases (names from the downloads page): `cloudflared-linux-amd64` or `cloudflared-linux-arm64`, from `https://github.com/cloudflare/cloudflared/releases/latest/download/<name>`. Rename it `cloudflared` and make it executable (`chmod +x cloudflared`). Keep it out of git.
2. Run it with the token: `./cloudflared tunnel --no-autoupdate run --token <TUNNEL_TOKEN>` (the form in Cloudflare's Docker example).
3. To start it with the bot, change the panel's start command so both start, for example `./cloudflared tunnel --no-autoupdate run --token $TUNNEL_TOKEN & pnpm bot` (together on the host: `& pnpm host:start`), and put `TUNNEL_TOKEN` in the panel's variables (never in the repo). **Not confirmed:** that the panel's start command accepts `&` and passes variables like this; if it does not, a small shell script that starts both is the fallback.
4. `localhost` works as the Service URL because cloudflared runs in the same container.

### 2b. A VPS with root

1. Install `cloudflared` from Cloudflare's package repository (the commands are on its downloads page).
2. `sudo cloudflared service install <TUNNEL_TOKEN>` (Cloudflare's Linux command). It starts on boot.

### 3. Check, then switch the site

1. Cloudflare, Tunnels: the tunnel shows `Healthy`.
2. From any machine: `curl https://<your hostname>/health` should answer. If it fails while the tunnel is healthy, check `http://localhost:25637/health` on the host.
3. Vercel, the Saku project, Settings, Environment Variables: set `BOT_API_URL` to `https://<your hostname>` (no trailing slash) for Production and redeploy the site. Then try a panel page.
4. To close the open port, run the two together on the host ([Together on Sparked Host](#together-on-sparked-host)): the API then listens on localhost only.

## The bot on Sparked Host today

The panel clones `ccr-08f534f3-bkx3j1` from GitHub, a branch that holds only the bot (`src/` at its root). Each start runs `git pull`, then `npm install --production`, then `node src/index.js`; the bot's variables are set on the panel, not in a `.env`. To deploy: `node scripts/host-deploy.mjs --push` commits this repo's `apps/bot` onto that branch as a fast-forward, then `node scripts/panel.mjs power restart` pulls and starts it. The webapp stays on Vercel this way.

**The bot's API from the site:** the host drops port 25637 from the internet, so the admin panel reaches the bot through Sparked Host's reverse proxy, `https://saku.sparked.network` (Network, the anchor icon on the primary port, HTTPS Origin off). Vercel's `BOT_API_URL` is set to that address; the panel loads (2026-12-03).

## The panel from the PC

`scripts/panel.mjs` talks to the Sparked Host panel's client API from the PC: status, power, the live console, a console command, startup variables, files (`cat` never prints an `.env`) and reinstall (which pulls from GitHub on this panel). It reads `SPARKED_API_KEY` (panel, API Credentials) and `SPARKED_SERVER_ID` from the git-ignored `.env` at the repo root; run it with no argument for the list. Startup variables that look secret are shown as set or not, never their values.

## Not written down yet (for Brian)

1. Which Sparked Host plan the bot is on (its memory decides whether the frontend can be built on the host), its primary port, and how a deploy reaches it today (Git options, upload) and how packages are installed there.
2. Which MongoDB (Atlas or other) and which plan. Backups: see [backups.md](backups.md).
3. The Vercel project name, its domains, and which env vars are set there.
4. The Node version both apps are tested on: neither `package.json` has an `engines` field and there is no `.nvmrc`. The host offers Node 12 to 26; GitHub runs the checks on 22.

// Starts the bot with the webapp served from the same process (SERVE_WEBAPP on), the way the
// Sparked Host panel runs it: docs/deploy.md. Runs from apps/bot, so the bot's own .env is the one read,
// as with `pnpm bot`. Usage: pnpm host:start, or this file as the panel's file to run.

const path = require("node:path");

process.env.SERVE_WEBAPP = "1";
process.chdir(path.join(__dirname, "..", "apps", "bot"));
require(path.join(process.cwd(), "src", "index.js"));

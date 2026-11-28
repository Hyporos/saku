const path = require("node:path");
const { pathToFileURL } = require("node:url");

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
// Where the API listens, and the webapp served from this same process when SERVE_WEBAPP is on
// (docs/deploy.md). Off, nothing changes: the API listens on every address and the webapp runs
// elsewhere. On, the webapp takes the public port and the API answers on localhost only.

const DEFAULT_API_PORT = 25637;
const DEFAULT_WEB_PORT = 8000;
const WEBAPP_SERVER = path.join(__dirname, "..", "..", "webapp", "src", "server.js");

const servesWebapp = () => ["1", "true", "yes"].includes(String(process.env.SERVE_WEBAPP ?? "").trim().toLowerCase());

const toPort = (value, fallback) => {
  const port = Number(value || fallback);
  if (!Number.isInteger(port) || port < 0 || port > 65535) throw new Error(`Not a port number: ${value}`);
  return port;
};

// The panel names the public port SERVER_PORT. A clash is refused here, before either listen.
function hostingPlan() {
  const apiPort = toPort(process.env.PORT, DEFAULT_API_PORT);
  if (!servesWebapp()) return { apiHost: "0.0.0.0", apiPort, webPort: null };
  const webPort = toPort(process.env.SERVER_PORT, DEFAULT_WEB_PORT);
  if (webPort === apiPort) {
    throw new Error(
      `SERVE_WEBAPP is on and the webapp's port (SERVER_PORT, ${webPort}) is also the bot API's port (PORT). ` +
        `Set PORT to another free number, for example ${apiPort + 1}: the API answers on localhost only and needs no allocation.`
    );
  }
  return { apiHost: "127.0.0.1", apiPort, webPort };
}

// The webapp's server is an ES module; it reads the same process.env the bot loaded. Production
// unless said otherwise, so the cookie is secure and SESSION_SECRET is required.
async function startWebapp({ webPort, apiPort, frontendDir }) {
  if (!process.env.NODE_ENV) process.env.NODE_ENV = "production";
  const webapp = await import(pathToFileURL(WEBAPP_SERVER).href);
  const app = webapp.createApp({
    frontendDir: frontendDir ?? webapp.FRONTEND_DIR,
    botApiUrl: `http://127.0.0.1:${apiPort}`,
  });
  return new Promise((resolve, reject) => {
    const server = app.listen(webPort, "0.0.0.0");
    server.once("listening", () => resolve(server));
    server.once("error", reject);
  });
}

module.exports = { hostingPlan, startWebapp };

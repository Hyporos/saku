const fs = require("node:fs");
const http = require("node:http");
const os = require("node:os");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const express = require("express");
const { hostingPlan, startWebapp } = require("../src/hosting.js");

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
// Where the API listens with SERVE_WEBAPP off and on, and the co-hosted start: the webapp served from
// this process reaching a stand-in bot API on localhost. No Discord, no database, no network.

let failures = 0;
const check = (name, ok, detail = "") => {
  console.log(`${ok ? "pass" : "FAIL"}  ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures++;
};

const withEnv = (vars, fn) => {
  const saved = {};
  for (const [key, value] of Object.entries(vars)) {
    saved[key] = process.env[key];
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  try {
    return fn();
  } finally {
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
};
const planFor = (vars) => withEnv({ PORT: undefined, SERVE_WEBAPP: undefined, SERVER_PORT: undefined, ...vars }, hostingPlan);

const request = (port, rawPath, headers = {}) =>
  new Promise((resolve, reject) => {
    const req = http.request({ host: "127.0.0.1", port, method: "GET", path: rawPath, headers }, (res) => {
      let body = "";
      res.on("data", (chunk) => (body += chunk));
      res.on("end", () => resolve({ status: res.statusCode, headers: res.headers, body }));
    });
    req.on("error", reject);
    req.end();
  });

async function main() {
  // ⎯⎯ The plan ⎯⎯ //
  const off = planFor({});
  check("off: the API listens on every address, port 25637", off.apiHost === "0.0.0.0" && off.apiPort === 25637 && off.webPort === null);
  check("off: PORT still moves the API", planFor({ PORT: "4000" }).apiPort === 4000);
  check("off: SERVER_PORT alone changes nothing", planFor({ SERVER_PORT: "25637" }).webPort === null);
  for (const value of ["0", "false", "no", ""]) {
    check(`SERVE_WEBAPP=${JSON.stringify(value)} is off`, planFor({ SERVE_WEBAPP: value }).apiHost === "0.0.0.0");
  }

  const on = planFor({ SERVE_WEBAPP: "1", SERVER_PORT: "25637", PORT: "25638" });
  check("on: the API listens on localhost only", on.apiHost === "127.0.0.1" && on.apiPort === 25638);
  check("on: the webapp takes the panel's port", on.webPort === 25637);
  check("on: true and yes count too", ["true", "YES"].every((v) => planFor({ SERVE_WEBAPP: v }).apiHost === "127.0.0.1"));
  check("on: the webapp defaults to 8000 without SERVER_PORT", planFor({ SERVE_WEBAPP: "1" }).webPort === 8000);

  let clash = null;
  try {
    planFor({ SERVE_WEBAPP: "1", SERVER_PORT: "25637" });
  } catch (error) {
    clash = error.message;
  }
  check("on: the API and the webapp on one port is refused, naming PORT", Boolean(clash?.includes("Set PORT")), clash ?? "no error");
  let bad = null;
  try {
    planFor({ SERVE_WEBAPP: "1", SERVER_PORT: "web" });
  } catch (error) {
    bad = error.message;
  }
  check("a port that is not a number is refused", Boolean(bad?.includes("Not a port number")));

  // ⎯⎯ The bind itself: localhost is not reachable on another address ⎯⎯ //
  const bound = express().listen(0, on.apiHost);
  await new Promise((resolve) => bound.once("listening", resolve));
  check("the co-hosted API socket is bound to 127.0.0.1", bound.address().address === "127.0.0.1");
  bound.close();

  // ⎯⎯ The co-hosted start ⎯⎯ //
  const seen = [];
  const botApi = express();
  botApi.all("*", (req, res) => {
    seen.push({ path: req.path, secret: req.headers["x-admin-secret"] });
    res.json({ ok: true });
  });
  const botServer = botApi.listen(0, "127.0.0.1");
  await new Promise((resolve) => botServer.once("listening", resolve));
  const apiPort = botServer.address().port;

  const site = fs.mkdtempSync(path.join(os.tmpdir(), "saku-cohost-"));
  fs.mkdirSync(path.join(site, "assets"));
  fs.writeFileSync(path.join(site, "index.html"), "<!doctype html><title>cohost index</title>");

  process.env.SESSION_SECRET = "cohost-test-secret";
  process.env.ADMIN_API_SECRET = "cohost-api-secret";
  delete process.env.NODE_ENV;

  let missing = null;
  try {
    await startWebapp({ webPort: 0, apiPort, frontendDir: path.join(site, "not-built") });
  } catch (error) {
    missing = error.message;
  }
  check("a missing build stops the start and names the command", Boolean(missing?.includes("pnpm host:build")), missing ?? "started");

  const web = await startWebapp({ webPort: 0, apiPort, frontendDir: site });
  const webPort = web.address().port;
  check("the webapp listens on every address", web.address().address === "0.0.0.0" || web.address().address === "::");
  check("the co-hosted webapp runs as production", process.env.NODE_ENV === "production");

  const index = await request(webPort, "/admin/scores");
  check("a client route gets the built index.html", index.status === 200 && index.body.includes("cohost index"));

  const { encodeSession } = await import(pathToFileURL(path.join(__dirname, "..", "..", "webapp", "src", "server.js")).href);
  const cookie = `saku_session=${encodeSession({ id: "300000000000000003", username: "m", avatar: "", isBee: false, isOwner: false }, "cohost-test-secret")}`;
  const proxied = await request(webPort, "/bot/api/character/Somebody", { cookie });
  check(
    "the proxy reaches the bot API on localhost with the secret",
    proxied.status === 200 && seen.at(-1)?.path === "/api/character/Somebody" && seen.at(-1)?.secret === "cohost-api-secret",
    `${proxied.status}`
  );
  const anonymous = await request(webPort, "/bot/api/character/Somebody");
  check("the proxy still needs a session", anonymous.status === 401);

  const login = await request(webPort, "/auth/login");
  check("cookies are secure when co-hosted", /;\s*Secure/i.test(String(login.headers["set-cookie"] ?? "")));

  web.close();
  botServer.close();
  fs.rmSync(site, { recursive: true, force: true });
}

main()
  .catch((error) => {
    console.error(error);
    failures++;
  })
  .finally(() => {
    console.log(failures ? `\n${failures} FAILED` : "\nall passed");
    process.exit(failures ? 1 : 0);
  });

import http from "node:http";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";
import express from "express";

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
// The webapp server's /bot/* proxy and /auth routes, driven over HTTP with a fake session and a fake
// bot. Run with `node tests/server.js` from apps/webapp. No Discord, no network.

const here = path.dirname(fileURLToPath(import.meta.url));
const OWNER_ID = "631337640754675725";
const BEE_ID = "200000000000000002";
const MEMBER_ID = "300000000000000003";

let failures = 0;
const check = (name, ok, detail = "") => {
  console.log(`${ok ? "pass" : "FAIL"}  ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures++;
};

const listen = async (app) => {
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  return server;
};

// Raw paths on purpose: fetch would resolve "..", which is exactly what the proxy must handle.
const request = (port, method, rawPath, { headers = {}, body } = {}) =>
  new Promise((resolve, reject) => {
    const req = http.request(
      { host: "127.0.0.1", port, method, path: rawPath, headers: { "Content-Type": "application/json", ...headers } },
      (res) => {
        let data = "";
        res.on("data", (chunk) => (data += chunk));
        res.on("end", () => resolve({ status: res.statusCode, headers: res.headers, body: data }));
      }
    );
    req.on("error", reject);
    if (body !== undefined) req.write(body);
    req.end();
  });

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

const seen = [];
const bot = express();
bot.use(express.json({ limit: "20mb" }));
bot.all("*", (req, res) => {
  seen.push({ method: req.method, path: req.path, headers: req.headers });
  res.json({ ok: true });
});
const botServer = await listen(bot);

process.env.LOCAL_BOT_API_URL = `http://127.0.0.1:${botServer.address().port}`;
process.env.ADMIN_API_SECRET = "proxy-test-secret";
const { createApp } = await import("../src/server.js");

// The session is whatever the x-test-user header says, so each request picks who is calling.
const fakeSession = (req, _res, next) => {
  const raw = req.headers["x-test-user"];
  req.session = {
    user: raw ? JSON.parse(raw) : undefined,
    regenerate: (cb) => cb(),
    destroy: (cb) => cb(),
  };
  next();
};
const web = await listen(createApp({ sessionMiddleware: fakeSession }));
const port = web.address().port;

const as = (user) => (user ? { "x-test-user": JSON.stringify(user) } : {});
const member = { id: MEMBER_ID, username: "member", avatar: "", isBee: false };
const bee = { id: BEE_ID, username: "bee", avatar: "", isBee: true };
const owner = { id: OWNER_ID, username: "owner", avatar: "", isBee: false };

const forwarded = async (user, method, rawPath, opts = {}) => {
  const before = seen.length;
  const res = await request(port, method, rawPath, { ...opts, headers: { ...as(user), ...opts.headers } });
  return { status: res.status, hit: seen.slice(before)[0] ?? null };
};

// ⎯⎯ Every /bot/* request needs a session ⎯⎯ //
const anonPaths = ["/bot/api/getAll", "/bot/api/character/Somebody", "/bot/api/admin/users", "/bot/api/ADMIN/users", "/bot/api/user/1"];
for (const p of anonPaths) {
  const { status, hit } = await forwarded(null, "GET", p);
  check(`anonymous ${p} is 401 and never reaches the bot`, status === 401 && !hit, `${status}`);
}

// ⎯⎯ A member gets the member routes, not the admin ones, in any spelling ⎯⎯ //
const adminSpellings = [
  "/bot/api/admin/users",
  "/bot/api/ADMIN/users",
  "/bot/api/Admin/users",
  "/bot/api/user/../admin/users",
  "/bot/api/user/%2e%2e/admin/users",
  "/bot/api/rankings/..%2F..%2Fadmin/users",
];
for (const p of adminSpellings) {
  const { status, hit } = await forwarded(member, "GET", p);
  const reachedAdmin = hit && hit.path.toLowerCase().startsWith("/api/admin");
  check(`a member cannot reach an admin route through ${p}`, !reachedAdmin, `${status} ${hit?.path ?? "not forwarded"}`);
}
for (const p of ["/bot/api/rankings/..%2F..%2Fadmin/users", "/bot/api/user/%2e%2e%5cadmin"]) {
  const { status, hit } = await forwarded(bee, "GET", p);
  check(`an encoded slash is never forwarded: ${p}`, status === 404 && !hit, `${status}`);
}

const getAll = await forwarded(member, "GET", "/bot/api/getAll");
check("a member cannot reach /getAll (not a path the webapp calls)", getAll.status === 404 && !getAll.hit, `${getAll.status}`);

const character = await forwarded(member, "GET", "/bot/api/character/Somebody");
check("a member's character lookup is forwarded", character.status === 200 && character.hit?.path === "/api/character/Somebody");
check("it carries the secret and who is asking", character.hit?.headers["x-admin-secret"] === "proxy-test-secret" && character.hit?.headers["x-admin-user-id"] === MEMBER_ID);

// ⎯⎯ Bees and the owner ⎯⎯ //
const beeUsers = await forwarded(bee, "GET", "/bot/api/admin/users");
check("a bee's admin request is forwarded", beeUsers.status === 200 && beeUsers.hit?.path === "/api/admin/users");
check("no x-admin-is-owner header is sent", beeUsers.hit && !("x-admin-is-owner" in beeUsers.hit.headers));

const ownerUsers = await forwarded(owner, "GET", "/bot/api/admin/users");
check("the owner reaches admin routes without the bee role", ownerUsers.status === 200 && ownerUsers.hit?.headers["x-admin-user-id"] === OWNER_ID);

const meOwner = JSON.parse((await request(port, "GET", "/auth/me", { headers: as(owner) })).body);
check("/auth/me tells the owner apart", meOwner.isOwner === true && meOwner.isBee === true && meOwner.id === OWNER_ID);
const meBee = JSON.parse((await request(port, "GET", "/auth/me", { headers: as(bee) })).body);
check("/auth/me for a bee", meBee.isOwner === false && meBee.isBee === true && meBee.username === "bee");
const meMember = JSON.parse((await request(port, "GET", "/auth/me", { headers: as(member) })).body);
check("/auth/me for a member", meMember.isOwner === false && meMember.isBee === false);
check("/auth/me without a session is 401", (await request(port, "GET", "/auth/me")).status === 401);

// ⎯⎯ Body limits ⎯⎯ //
const big = JSON.stringify({ pad: "a".repeat(200 * 1024) });
const bigScore = await forwarded(bee, "POST", "/bot/api/admin/scores", { body: big });
check("200 KB on an ordinary route is refused", bigScore.status === 413 && !bigScore.hit, `${bigScore.status}`);
const screenshot = JSON.stringify({ image: { data: "a".repeat(3 * 1024 * 1024), mimeType: "image/png" }, week: "2026-11-25" });
const scan = await forwarded(bee, "POST", "/bot/api/admin/scanner/scan", { body: screenshot });
check("a 3 MB screenshot on the scan route goes through", scan.status === 200 && scan.hit?.path === "/api/admin/scanner/scan", `${scan.status}`);
const anonBig = await forwarded(null, "POST", "/bot/api/admin/scanner/scan", { body: `{"x":"${"a".repeat(1024 * 1024)}` });
check("an anonymous upload is refused before it is parsed", anonBig.status === 401, `${anonBig.status}`);

// ⎯⎯ Rate limits never stop a normal scan ⎯⎯ //
let scanBlocked = 0;
for (let i = 0; i < 25; i++) {
  const res = await forwarded(bee, "POST", "/bot/api/admin/scanner/scan", { body: JSON.stringify({ image: { data: "x" }, week: "2026-11-25" }) });
  if (res.status !== 200) scanBlocked++;
}
check("25 screenshots in a minute are never blocked", scanBlocked === 0, `${scanBlocked} blocked`);

// ⎯⎯ OAuth state ⎯⎯ //
const login = await request(port, "GET", "/auth/login");
const state = new URL(login.headers.location).searchParams.get("state");
const cookie = String(login.headers["set-cookie"] ?? "").split(";")[0];
check("login sends a random state and sets its cookie", /^[0-9a-f]{32}$/.test(state ?? "") && cookie.endsWith(`=${state}`));

const noState = await request(port, "GET", "/auth/callback?code=abc", { headers: { cookie } });
check("a callback without the state is refused", noState.headers.location?.endsWith("/login?error=auth_failed"));
const wrongState = await request(port, "GET", `/auth/callback?code=abc&state=${"0".repeat(32)}`, { headers: { cookie } });
check("a callback with someone else's state is refused", wrongState.headers.location?.endsWith("/login?error=auth_failed"));
const noCookie = await request(port, "GET", `/auth/callback?code=abc&state=${state}`);
check("a callback with no state cookie is refused", noCookie.headers.location?.endsWith("/login?error=auth_failed"));
const rightState = await request(port, "GET", `/auth/callback?state=${state}`, { headers: { cookie } });
check("a matching state gets past the check", rightState.headers.location?.endsWith("/login?error=no_code"));

// ⎯⎯ Production startup ⎯⎯ //
const prod = spawnSync(process.execPath, ["--input-type=module", "-e", "await import('./src/server.js')"], {
  cwd: path.join(here, ".."),
  env: { ...process.env, NODE_ENV: "production", SESSION_SECRET: "", WEB_ORIGIN: "" },
  encoding: "utf8",
});
check("production refuses to start without SESSION_SECRET", prod.status !== 0 && prod.stderr.includes("SESSION_SECRET"));
const prodOk = spawnSync(process.execPath, ["--input-type=module", "-e", "await import('./src/server.js')"], {
  cwd: path.join(here, ".."),
  env: { ...process.env, NODE_ENV: "production", SESSION_SECRET: "set", WEB_ORIGIN: "" },
  encoding: "utf8",
});
check("production without WEB_ORIGIN starts and warns once", prodOk.status === 0 && prodOk.stderr.split("WEB_ORIGIN is not set").length === 2);

web.close();
botServer.close();
console.log(failures ? `\n${failures} FAILED` : "\nall passed");
process.exit(failures ? 1 : 0);

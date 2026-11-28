const express = require("express");
const { ROLES, USERS } = require("../src/config/ids.js");

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
// The bot's own gate, driven over real HTTP with a fake guild and no database. A capital letter in
// /ADMIN used to skip the webapp's bee check, and the bot believed whatever identity it was handed.
// Every request here is refused before a route touches Mongo, so nothing waits on a connection.

const SECRET = "test-secret-0123456789";
process.env.ADMIN_API_SECRET = SECRET;
process.env.SAKU_GUILD_ID = "100000000000000001";

const BEE_ID = "200000000000000002";
const MEMBER_ID = "300000000000000003";

let failures = 0;
const check = (name, ok, detail = "") => {
  console.log(`${ok ? "pass" : "FAIL"}  ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures++;
};

const fakeMember = (roles) => ({ roles: { cache: new Set(roles) } });
const guild = {
  members: {
    fetch: async (id) => {
      if (id === BEE_ID) return fakeMember([ROLES.BEE]);
      if (id === MEMBER_ID) return fakeMember([ROLES.MEMBER]);
      throw new Error("Unknown Member");
    },
  },
};
const client = { guilds: { cache: new Map([[process.env.SAKU_GUILD_ID, guild]]), fetch: async () => guild } };

let dstOffset = 0;
const registry = {
  getDstOffset: () => dstOffset,
  setDstOffset: (value) => { dstOffset = value; },
  getDefinitions: () => [],
  computeNextRun: () => null,
};

function collect(router, found = []) {
  for (const layer of router.stack ?? []) {
    if (layer.route) {
      const routePath = layer.route.path.replace(/\(\\d\{4\}[^)]*\)/g, "");
      for (const method of Object.keys(layer.route.methods)) {
        if (layer.route.methods[method]) found.push({ method: method.toUpperCase(), path: routePath });
      }
    } else if (layer.handle?.stack) {
      collect(layer.handle, found);
    }
  }
  return found;
}

const concrete = (routePath) =>
  routePath
    .replace(":date", "2026-11-25")
    .replace(/:(id|userId)/g, "123456789012345678")
    .replace(/:[A-Za-z]+/g, "Somebody");

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

(async () => {
  const routes = require("../src/api/index.js");
  const app = express();
  app.set("case sensitive routing", true);
  app.set("client", client);
  app.set("cronRegistry", registry);
  app.use("/api", routes);

  const server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  const base = `http://127.0.0.1:${server.address().port}/api`;

  const call = (method, pathname, { headers = {}, body } = {}) =>
    fetch(`${base}${pathname}`, {
      method,
      headers: { "Content-Type": "application/json", ...headers },
      body: body === undefined || method === "GET" ? undefined : body,
    }).then((res) => res.status);

  const withSecret = (extra = {}) => ({ "x-admin-secret": SECRET, ...extra });

  const admin = collect(routes).filter((r) => r.path.startsWith("/admin"));
  check("found the admin routes", admin.length > 20, `${admin.length}`);

  const spellings = (p) => [p, p.replace("/admin", "/ADMIN"), p.replace("/admin", "/Admin")];

  const anon = [];
  const notBee = [];
  const ownerHeader = [];
  for (const route of admin) {
    for (const spelled of spellings(concrete(route.path))) {
      const label = `${route.method} ${spelled}`;
      if ((await call(route.method, spelled, { headers: withSecret(), body: "{}" })) !== 401) anon.push(label);
      const memberHeaders = withSecret({ "x-admin-user-id": MEMBER_ID });
      if ((await call(route.method, spelled, { headers: memberHeaders, body: "{}" })) !== 403) notBee.push(label);
      const forged = withSecret({ "x-admin-user-id": MEMBER_ID, "x-admin-is-owner": "true" });
      if ((await call(route.method, spelled, { headers: forged, body: "{}" })) !== 403) ownerHeader.push(label);
    }
  }
  check("no actor id: 401 on every admin route in every letter case", anon.length === 0, anon.join(", "));
  check("a non-bee: 403 on every admin route in every letter case", notBee.length === 0, notBee.join(", "));
  check("x-admin-is-owner grants nothing", ownerHeader.length === 0, ownerHeader.join(", "));

  const junkId = await call("GET", "/admin/scheduled-tasks", { headers: withSecret({ "x-admin-user-id": "nope" }) });
  check("an actor id that is not a Discord id is refused", junkId === 401, `${junkId}`);

  const strangerId = "400000000000000004";
  const stranger = await call("GET", "/admin/scheduled-tasks", { headers: withSecret({ "x-admin-user-id": strangerId }) });
  check("someone not in the guild is refused", stranger === 403, `${stranger}`);

  // ⎯⎯ Bees and the owner ⎯⎯ //
  const bee = withSecret({ "x-admin-user-id": BEE_ID });
  const owner = withSecret({ "x-admin-user-id": USERS.OWNER });
  check("a bee reaches a bee route", (await call("GET", "/admin/scheduled-tasks", { headers: bee })) === 200);
  check("the owner reaches a bee route", (await call("GET", "/admin/scheduled-tasks", { headers: owner })) === 200);
  check("a bee reaches nothing through /ADMIN", (await call("GET", "/ADMIN/scheduled-tasks", { headers: bee })) === 404);

  const beeDst = await call("PATCH", "/admin/scheduled-tasks/dst", {
    headers: { ...bee, "x-admin-is-owner": "true" },
    body: JSON.stringify({ dstOffset: 1 }),
  });
  check("a bee with the owner header cannot change DST", beeDst === 403 && dstOffset === 0, `${beeDst}`);
  const ownerDst = await call("PATCH", "/admin/scheduled-tasks/dst", { headers: owner, body: JSON.stringify({ dstOffset: 1 }) });
  check("the owner can change DST", ownerDst === 200 && dstOffset === 1, `${ownerDst}`);

  const beeClear = await call("DELETE", "/admin/action-log", { headers: { ...bee, "x-admin-is-owner": "true" } });
  check("a bee with the owner header cannot clear the action log", beeClear === 403, `${beeClear}`);

  // ⎯⎯ The secret, and bodies ⎯⎯ //
  check("no secret: 403 on a public route", (await call("GET", "/getAll")) === 403);
  check("a wrong secret of the same length: 403", (await call("GET", "/getAll", { headers: { "x-admin-secret": SECRET.replace("0", "x") } })) === 403);
  check("public routes are case sensitive", (await call("GET", "/GETALL", { headers: withSecret() })) === 404);

  const huge = `{"x":"${"a".repeat(5 * 1024 * 1024)}`; // broken JSON on purpose: parsing it would 400
  check("an oversized body without the secret is refused before parsing", (await call("POST", "/admin/scanner/scan", { body: huge })) === 403);

  const big = JSON.stringify({ dstOffset: 1, pad: "a".repeat(200 * 1024) });
  check("a 200 KB body on an ordinary route is refused", (await call("PATCH", "/admin/scheduled-tasks/dst", { headers: owner, body: big })) === 413);

  server.close();
  console.log(failures ? `\n${failures} FAILED` : "\nall passed");
  process.exit(failures ? 1 : 0);
})().catch((error) => {
  console.error(error);
  process.exit(1);
});

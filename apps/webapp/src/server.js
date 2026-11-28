import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import express from "express";
import axios from "axios";
import cors from "cors";
import { rateLimit } from "express-rate-limit";
import "dotenv/config";
import { ROLES, isOwner } from "./config/ids.js";

const PORT = process.env.PORT || 8000;
const LOCAL_WEB_ORIGIN = "http://localhost:5173";
const LOCAL_BOT_API_URL = "http://127.0.0.1:25637";
const DISCORD_API = "https://discord.com/api/v10";
const OAUTH_STATE_COOKIE = "saku_oauth_state";
const SESSION_COOKIE = "saku_session";
const SESSION_MAX_AGE_MS = 1000 * 60 * 60 * 24;
const DEV_SESSION_SECRET = "dev-secret-change-me";
const isProd = process.env.NODE_ENV === "production" || Boolean(process.env.VERCEL);
// The built frontend, served by this server only when the bot hosts the webapp too (docs/deploy.md).
// On Vercel, Vercel serves it itself.
export const FRONTEND_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "dist");

// The only bot paths the webapp itself calls. Anything else (/getAll hands back the whole roster)
// stays unreachable from the internet even for a signed-in member.
const FORWARDED_PREFIXES = ["/api/admin/", "/api/character/", "/api/rankings/", "/api/user/"];
const SCAN_PATH = "/api/admin/scanner/scan";
const USER_PREFIX = "/api/user/";

if (isProd && !process.env.SESSION_SECRET) {
  throw new Error("SESSION_SECRET is not set: refusing to sign session cookies with a public string");
}
if (isProd && !process.env.WEB_ORIGIN) {
  console.warn(
    "WARNING: WEB_ORIGIN is not set. Login redirects are built from the request's Host header; set WEB_ORIGIN to the site's address."
  );
}

function getRequestOrigin(req) {
  if (process.env.WEB_ORIGIN) return process.env.WEB_ORIGIN;
  if (!isProd) return LOCAL_WEB_ORIGIN;
  const protoHeader = req.headers["x-forwarded-proto"];
  const proto = typeof protoHeader === "string"
    ? protoHeader.split(",")[0]
    : (req.protocol || "https");
  const host = req.headers["x-forwarded-host"] || req.headers.host;
  if (host) return `${proto}://${host}`;
  return LOCAL_WEB_ORIGIN;
}

const readCookie = (req, name) => {
  for (const part of String(req.headers.cookie ?? "").split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key !== name) continue;
    try {
      return decodeURIComponent(rest.join("="));
    } catch {
      return null;
    }
  }
  return null;
};

const sameSecret = (a, b) => {
  const left = Buffer.from(String(a ?? ""));
  const right = Buffer.from(String(b ?? ""));
  return left.length > 0 && left.length === right.length && crypto.timingSafeEqual(left, right);
};

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
// The session is the cookie itself: the user and an expiry, signed with SESSION_SECRET, so any
// server instance can read it and nothing is kept in memory. The expiry inside is what counts; the
// cookie's own max-age only tidies the browser.

const sign = (payload, secret) => crypto.createHmac("sha256", secret).update(payload).digest("base64url");

export function encodeSession(user, secret, now = Date.now()) {
  const payload = Buffer.from(
    JSON.stringify({
      id: user.id,
      username: user.username,
      avatar: user.avatar,
      isBee: user.isBee,
      isOwner: user.isOwner,
      exp: now + SESSION_MAX_AGE_MS,
    })
  ).toString("base64url");
  return `${payload}.${sign(payload, secret)}`;
}

export function decodeSession(value, secret, now = Date.now()) {
  const [payload, signature, extra] = String(value ?? "").split(".");
  if (!payload || !signature || extra !== undefined) return null;
  if (!sameSecret(signature, sign(payload, secret))) return null;
  let data;
  try {
    data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
  } catch {
    return null;
  }
  if (typeof data?.id !== "string" || !/^\d+$/.test(data.id)) return null;
  if (typeof data.exp !== "number" || data.exp <= now) return null;
  return {
    id: data.id,
    username: String(data.username ?? ""),
    avatar: String(data.avatar ?? ""),
    isBee: data.isBee === true,
    isOwner: data.isOwner === true,
  };
}

const sessionCookieOptions = { httpOnly: true, sameSite: "lax", secure: isProd, path: "/" };

const isAdminPath = (pathname) => pathname === "/api/admin" || pathname.startsWith("/api/admin/");

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

// frontendDir: also serve the built frontend from there, with the single-page fallback.
// botApiUrl: where the proxy finds the bot, ahead of BOT_API_URL (the co-hosted bot passes its own
// localhost address).
export function createApp({ frontendDir, botApiUrl: fixedBotApiUrl } = {}) {
  const indexFile = frontendDir ? path.join(frontendDir, "index.html") : null;
  if (indexFile && !fs.existsSync(indexFile)) {
    throw new Error(`The webapp is not built: ${indexFile} is missing. Run pnpm host:build from the repo root, or upload apps/webapp/dist.`);
  }
  const app = express();
  const sessionSecret = process.env.SESSION_SECRET || DEV_SESSION_SECRET;
  app.set("trust proxy", 1);

  const allowedOrigins = new Set(
    [
      LOCAL_WEB_ORIGIN,
      process.env.WEB_ORIGIN,
      "https://sakubot.com",
      "https://www.sakubot.com",
    ].filter(Boolean)
  );

  // Every *.vercel.app site used to be trusted with credentials. A deploy's own address is still
  // allowed, because a browser sends Origin on its same-origin POSTs too.
  app.use(
    cors((req, cb) => {
      const origin = req.headers.origin;
      const ownOrigin = `${req.protocol}://${req.headers["x-forwarded-host"] || req.headers.host}`;
      if (!origin || allowedOrigins.has(origin) || origin === ownOrigin) {
        return cb(null, { origin: true, credentials: true });
      }
      return cb(new Error("Not allowed by CORS"));
    })
  );

  app.use((req, _res, next) => {
    req.session = { user: decodeSession(readCookie(req, SESSION_COOKIE), sessionSecret) };
    next();
  });

  const authLimiter = rateLimit({ windowMs: 60_000, limit: 60, standardHeaders: "draft-7", legacyHeaders: false });
  // Per signed-in user, after the session check. Generous: a bee submitting a week of screenshots
  // and rescanning a few must never be stopped.
  const perUser = (limit) =>
    rateLimit({
      windowMs: 60_000,
      limit,
      standardHeaders: "draft-7",
      legacyHeaders: false,
      keyGenerator: (req) => req.session.user.id,
    });
  const botLimiter = perUser(300);
  const scanLimiter = perUser(60);
  const json = express.json({ limit: "100kb" });
  const scanJson = express.json({ limit: "10mb" });

  // ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

  app.use("/auth", authLimiter);

  // Redirect the user to Discord's OAuth2 authorization page. The state lives in its own short cookie
  // rather than the session, so it still matches when the callback lands on another server instance.
  app.get("/auth/login", (_req, res) => {
    const state = crypto.randomBytes(16).toString("hex");
    res.cookie(OAUTH_STATE_COOKIE, state, {
      httpOnly: true,
      sameSite: "lax",
      secure: isProd,
      maxAge: 10 * 60 * 1000,
      path: "/auth",
    });
    const params = new URLSearchParams({
      client_id: process.env.DISCORD_CLIENT_ID,
      redirect_uri: process.env.DISCORD_REDIRECT_URI,
      response_type: "code",
      // identify — user profile, guilds.members.read — server roles
      scope: "identify guilds.members.read",
      state,
    });
    res.redirect(`https://discord.com/api/oauth2/authorize?${params}`);
  });

  // Exchange the OAuth2 code for a token, verify guild membership and roles
  app.get("/auth/callback", async (req, res) => {
    const appOrigin = getRequestOrigin(req);
    const { code, state } = req.query;
    const expectedState = readCookie(req, OAUTH_STATE_COOKIE);
    res.clearCookie(OAUTH_STATE_COOKIE, { path: "/auth" });
    // Without this, a link carrying someone else's code signs the visitor into that account.
    if (!sameSecret(state, expectedState)) return res.redirect(`${appOrigin}/login?error=auth_failed`);
    if (!code) return res.redirect(`${appOrigin}/login?error=no_code`);

    try {
      // Exchange the authorization code for an access token
      const tokenRes = await axios.post(
        `${DISCORD_API}/oauth2/token`,
        new URLSearchParams({
          client_id: process.env.DISCORD_CLIENT_ID,
          client_secret: process.env.DISCORD_CLIENT_SECRET,
          grant_type: "authorization_code",
          code: String(code),
          redirect_uri: process.env.DISCORD_REDIRECT_URI,
        }),
        { headers: { "Content-Type": "application/x-www-form-urlencoded" } }
      );

      const { access_token } = tokenRes.data;

      // Fetch the Discord user's profile
      const userRes = await axios.get(`${DISCORD_API}/users/@me`, {
        headers: { Authorization: `Bearer ${access_token}` },
      });

      const { id, username, avatar } = userRes.data;

      // Fetch the user's membership info for the Saku guild (roles, nickname, etc.)
      const memberRes = await axios.get(
        `${DISCORD_API}/users/@me/guilds/${process.env.SAKU_GUILD_ID}/member`,
        { headers: { Authorization: `Bearer ${access_token}` } }
      );

      const roles = memberRes.data.roles ?? [];

      // Friends (role) are not permitted to access the dashboard
      if (roles.includes(ROLES.FRIEND)) {
        return res.redirect(`${appOrigin}/login?error=friends`);
      }

      const avatarUrl = avatar
        ? `https://cdn.discordapp.com/avatars/${id}/${avatar}.webp`
        : `https://cdn.discordapp.com/embed/avatars/${Number(BigInt(id) % 5n)}.png`;

      // A new cookie on every login, so one planted before it is worth nothing after.
      const owner = isOwner(id);
      const user = { id, username, avatar: avatarUrl, isBee: roles.includes(ROLES.BEE) || owner, isOwner: owner };
      res.cookie(SESSION_COOKIE, encodeSession(user, sessionSecret), {
        ...sessionCookieOptions,
        maxAge: SESSION_MAX_AGE_MS,
      });
      res.redirect(appOrigin);
    } catch (error) {
      console.error("OAuth2 callback error:", error?.response?.data ?? error);

      // If Discord returns 404 the user is simply not in the guild
      const status = error?.response?.status;
      const errorKey = status === 404 ? "not_in_guild" : "auth_failed";
      res.redirect(`${appOrigin}/login?error=${errorKey}`);
    }
  });

  // Return the authenticated user from the session, or 401 if not logged in
  app.get("/auth/me", (req, res) => {
    const user = req.session.user;
    if (!user) return res.status(401).json({ error: "Unauthorized" });
    res.json(user);
  });

  // Clear the session cookie and redirect back to the login page
  app.get("/auth/logout", (req, res) => {
    res.clearCookie(SESSION_COOKIE, sessionCookieOptions);
    res.redirect(`${getRequestOrigin(req)}/login`);
  });

  // ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

  // Proxy /bot/* to the bot's Express API server-side. This avoids Mixed Content errors when the
  // webapp is served over HTTPS but the bot API is plain HTTP (e.g. a raw VPS/game-host IP).
  //
  // Paths are decided on the form the bot will actually receive: dot segments resolved the way the
  // request library resolves them, then lowercased, because the bot used to match /ADMIN as /admin.
  app.all("/bot/*", (req, res, next) => {
    if (!req.session.user) return res.status(401).json({ error: "Unauthorized" });
    const targetPath = new URL(req.path.replace(/^\/bot/, ""), "http://bot").pathname;
    const lower = targetPath.toLowerCase();
    // An encoded slash or backslash names no real route, and a bot that ever decodes before routing
    // would read it as a separator the checks below never saw.
    if (/%(2f|5c)/.test(lower)) return res.status(404).json({ error: "Not found" });
    if (!FORWARDED_PREFIXES.some((prefix) => lower.startsWith(prefix)) && !isAdminPath(lower)) {
      return res.status(404).json({ error: "Not found" });
    }
    if (isAdminPath(lower) && !req.session.user.isBee) {
      return res.status(403).json({ error: "Forbidden" });
    }
    // A member reads only their own user record (which characters are theirs); bees may read anyone's
    if (lower.startsWith(USER_PREFIX) && !req.session.user.isBee && targetPath.slice(USER_PREFIX.length) !== req.session.user.id) {
      return res.status(403).json({ error: "Forbidden" });
    }
    res.locals.targetPath = targetPath;
    res.locals.isScan = lower === SCAN_PATH;
    next();
  });

  app.all("/bot/*", botLimiter, (req, res, next) => (res.locals.isScan ? scanLimiter(req, res, next) : next()));
  app.all("/bot/*", (req, res, next) => (res.locals.isScan ? scanJson : json)(req, res, next));

  app.all("/bot/*", async (req, res) => {
    const envBotApiUrl = isProd ? process.env.BOT_API_URL : (process.env.LOCAL_BOT_API_URL || LOCAL_BOT_API_URL);
    const botApiUrl = fixedBotApiUrl || envBotApiUrl;
    if (!botApiUrl) {
      return res.status(503).json({ error: "BOT_API_URL is not configured" });
    }

    const query = req.url.includes("?") ? "?" + req.url.split("?")[1] : "";
    const targetUrl = `${botApiUrl}${res.locals.targetPath}${query}`;

    // The bot requires the secret on EVERY route: its port is internet-reachable when it runs apart
    // from the webapp. It also checks the caller's bee role itself, live, from this id.
    const headers = {
      "Content-Type": "application/json",
      "x-admin-secret": process.env.ADMIN_API_SECRET ?? "",
      "x-admin-user-id": req.session.user.id,
    };

    try {
      const botRes = await axios({
        method: req.method,
        url: targetUrl,
        data: Object.keys(req.body ?? {}).length ? req.body : undefined,
        headers,
      });
      res.status(botRes.status).json(botRes.data);
    } catch (error) {
      const status = error?.response?.status ?? 502;
      res.status(status).json(error?.response?.data ?? { error: "Bot API error" });
    }
  });

  if (frontendDir) serveFrontend(app, frontendDir, indexFile);

  return app;
}

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
// Mounted after /auth and /bot, so neither can be answered by a file or by index.html. Vite names
// everything under assets/ by its content, so those keep for a year; index.html names the current
// ones and is never kept. A missing asset is a 404, never index.html served as a script.

const ASSET_CACHE = "public, max-age=31536000, immutable";

function serveFrontend(app, frontendDir, indexFile) {
  const assetsDir = path.join(frontendDir, "assets") + path.sep;
  app.use(
    express.static(frontendDir, {
      index: false,
      // The default only skips a dotfile itself, not files inside a dot folder (/.git/config).
      dotfiles: "ignore",
      setHeaders: (res, filePath) => {
        if (filePath.startsWith(assetsDir)) res.setHeader("Cache-Control", ASSET_CACHE);
        else if (filePath === indexFile) res.setHeader("Cache-Control", "no-store");
      },
    })
  );
  app.use((req, res, next) => {
    if (req.method !== "GET" && req.method !== "HEAD") return next();
    const lower = req.path.toLowerCase();
    if (["/auth", "/bot", "/assets"].some((prefix) => lower === prefix || lower.startsWith(`${prefix}/`))) return next();
    res.setHeader("Cache-Control", "no-store");
    res.sendFile(indexFile);
  });
}

const app = createApp();

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  app.listen(PORT, () => {
    console.log(`Server started on port ${PORT}`);
  });
}

export default app;

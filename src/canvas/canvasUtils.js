const { createCanvas, loadImage, GlobalFonts } = require("@napi-rs/canvas");
const { request } = require("undici");

const { PANEL_COLORS } = require("../config/brand.js");

// Registered once for the whole process rather than once per canvas module. Karla is the panel's font
// (decision 46); the cards only draw its Regular weight, so that is the one file shipped.
GlobalFonts.registerFromPath(require.resolve("../assets/fonts/Karla-Regular.ttf"), "Karla");
const font = (px) => `${px}px Karla`;

// The two pictures are drawn as one rounded card in the panel's colour (decision 52, Panel feel).
const CARD = { fill: PANEL_COLORS.panel, radius: 16, number: PANEL_COLORS.accent, label: "rgba(255, 255, 255, 0.85)" };

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
// Shared between the level card and the leaderboard: both draw a circular avatar, sanitize a display
// name and sit on a background image, and all three were written twice.

const DEFAULT_AVATAR = "https://cdn.discordapp.com/embed/avatars/0.png";

// Discord renders these at roughly half their pixel size, so everything is drawn at 2x and scaled
// back down on the way out. Text that used to look soft comes out sharp for a slightly larger PNG.
const SCALE = 2;

function createHiDpiCanvas(width, height) {
  const canvas = createCanvas(width * SCALE, height * SCALE);
  const context = canvas.getContext("2d");
  context.scale(SCALE, SCALE);
  return { canvas, context };
}

// Avatars are cached by URL, which is safe because a Discord avatar URL contains the image hash: a
// changed avatar is a different URL and misses the cache on its own. The promise is what gets stored,
// so ten rows asking for the same avatar at once share one download.
const AVATAR_CACHE_MAX = 100;
const AVATAR_TIMEOUT_MS = 6000;
// How long a URL that would not load is left alone for. Without this, an avatar that stalls costs the
// full timeout again on every single view of the page it is on.
const RETRY_AFTER_MS = 5 * 60 * 1000;

const avatars = new Map();
const unreachable = new Map();

function loadAvatar(url) {
  const key = url ?? DEFAULT_AVATAR;
  if (avatars.has(key)) return avatars.get(key);

  const failedAt = unreachable.get(key);
  if (failedAt && Date.now() - failedAt < RETRY_AFTER_MS) return Promise.reject(new Error("avatar recently unreachable"));

  const pending = (async () => {
    // Bounded on purpose, three ways. undici waits five minutes by default, and every avatar on a page
    // is awaited together, so one download that stalls holds the entire card back long past the point
    // where anyone is still waiting for it — which is exactly how a page came to never appear at all.
    const { body } = await request(key, {
      headersTimeout: AVATAR_TIMEOUT_MS,
      bodyTimeout: AVATAR_TIMEOUT_MS,
      // A hard ceiling on the whole thing, whichever phase is the one that stalls.
      signal: AbortSignal.timeout(AVATAR_TIMEOUT_MS),
    });
    return loadImage(Buffer.from(await body.arrayBuffer()));
  })();

  avatars.set(key, pending);
  pending.catch(() => {
    avatars.delete(key);
    unreachable.set(key, Date.now());
    if (unreachable.size > AVATAR_CACHE_MAX) unreachable.delete(unreachable.keys().next().value);
  });
  if (avatars.size > AVATAR_CACHE_MAX) avatars.delete(avatars.keys().next().value);
  return pending;
}

// Asking for the size actually drawn instead of the full-resolution original: the leaderboard draws
// avatars at 35px and was pulling down 1024px PNGs for every one of them.
const avatarUrlOf = (member, size) =>
  member?.avatarURL?.({ extension: "png", size }) ??
  member?.user?.displayAvatarURL?.({ extension: "png", size }) ??
  member?.displayAvatarURL?.({ extension: "png", size }) ??
  DEFAULT_AVATAR;

// Never rejects: a member who has left, a broken avatar or a network blip all fall back to the
// default avatar rather than taking the whole card down.
async function avatarFor(member, size) {
  try {
    return await loadAvatar(avatarUrlOf(member, size));
  } catch {
    return loadAvatar(DEFAULT_AVATAR).catch(() => null);
  }
}

// ⎯⎯ Text ⎯⎯ //

const STRIP_PARENS = /\s*\(.*?\)\s*/g;
const STRIP_EMOJI = /\p{Emoji_Presentation}|\p{Extended_Pictographic}/gu;

// `member.username` does not exist on a GuildMember, which is what this used to read: anyone without
// a server nickname produced undefined and the strip below threw. `displayName` is the real accessor
// and already resolves nickname, then global name, then username.
function displayNameOf(member, fallback = "Unknown") {
  let raw = "";
  try {
    raw = String(member?.displayName ?? member?.nickname ?? member?.user?.username ?? "");
  } catch {
    // `displayName` is a getter that reads through to `this.user`, which a partial member may not
    // have. One row throwing here used to take the whole card down with it.
    raw = String(member?.nickname ?? member?.user?.username ?? "");
  }
  const cleaned = raw.replace(STRIP_PARENS, " ").replace(STRIP_EMOJI, "").replace(/\s+/g, " ").trim();
  // An all-emoji nickname sanitizes down to nothing, which used to render as a blank row.
  return cleaned || raw.trim() || fallback;
}

// Names had no width limit at all, so a long one ran under the progress bar on the level card and
// straight into the level column on the leaderboard.
function fitText(context, text, maxWidth) {
  if (context.measureText(text).width <= maxWidth) return text;
  let out = text;
  while (out.length > 1 && context.measureText(`${out}…`).width > maxWidth) out = out.slice(0, -1);
  return `${out}…`;
}

// ⎯⎯ Shapes ⎯⎯ //

function drawCircularImage(context, image, x, y, size) {
  if (!image) return;
  context.save();
  context.beginPath();
  context.arc(x + size / 2, y + size / 2, size / 2, 0, Math.PI * 2, true);
  context.closePath();
  context.clip();
  context.drawImage(image, x, y, size, size);
  context.restore();
}

// The corner radius is clamped to what the box can actually hold. The hand-rolled arcTo version drew
// a malformed blob once the filled width dropped below twice the radius, which is exactly what a
// nearly-empty progress bar looks like.
function fillRoundedRect(context, x, y, width, height, radius) {
  if (width <= 0 || height <= 0) return;
  context.beginPath();
  context.roundRect(x, y, width, height, Math.min(radius, width / 2, height / 2));
  context.fill();
}

// Labels in the card's label colour and numbers in pink, drawn one after another from x. Each piece
// is [text, isNumber].
function drawTextRun(context, pieces, x, y, labelColor = CARD.label) {
  for (const [text, isNumber] of pieces) {
    context.fillStyle = isNumber ? CARD.number : labelColor;
    context.fillText(text, x, y);
    x += context.measureText(text).width;
  }
}

module.exports = {
  CARD,
  DEFAULT_AVATAR,
  font,
  createHiDpiCanvas,
  drawTextRun,
  avatarFor,
  displayNameOf,
  fitText,
  drawCircularImage,
  fillRoundedRect,
};

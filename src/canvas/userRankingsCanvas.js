const { AttachmentBuilder } = require("discord.js");
const { loadImage } = require("@napi-rs/canvas");
const { request } = require("undici");
const {
  CARD,
  font,
  createHiDpiCanvas,
  displayNameOf,
  fitText,
  drawCircularImage,
  fillRoundedRect,
  DEFAULT_AVATAR,
} = require("./canvasUtils.js");

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

const WIDTH = 500;
const HEIGHT = 550;
const AVATAR = { x: 85, size: 35 };
// Each row is a band of ROW.step; the podium washes and the "you are here" glow fill the inner box.
const ROW = { top: 15, step: 52, x: 15, width: 470, inset: 4, height: 44, radius: 10 };
const DIVIDER = { x: 30, width: 440, color: "rgba(194, 194, 194, 0.1)" };
const NAME_X = AVATAR.x + AVATAR.size + 10;
const LEVEL_X = WIDTH - 200;
const NAME_MAX_WIDTH = LEVEL_X - NAME_X - 6;
// Gold, silver and bronze, brightest at the left and gone by three quarters across
const PODIUM_WASH = ["rgba(234, 179, 8, 0.13)", "rgba(194, 194, 194, 0.10)", "rgba(205, 127, 50, 0.12)"];
const YOU_WASH = "rgba(255, 195, 197, 0.22)";

// Members are still looked up one id at a time, exactly as they always have been. Every attempt to
// make this cleverer — batching it, putting a shorter clock on it — ended with real people rendering
// as Unknown Member, so it is left alone.
const MEMBER_DEADLINE_MS = 4000;

// Pictures are the one thing on a clock. undici waits five minutes by default and image decoding has
// no limit at all, so one avatar that never answers used to hold the whole page open.
//
// This does NOT use canvasUtils' cached avatarFor, and that is deliberate. Routing the leaderboard
// through the shared cache — or lengthening this deadline to match it — was tried and reverted: a page
// of thirty rows is a completely different problem from the level card's single avatar, and every
// version that shared the machinery ended with real members rendering as Unknown Member. Only the URL
// is shared, because a second copy of that literal is just a second thing to get wrong.
const DEADLINE_MS = 1500;

const withDeadline = (work, ms = DEADLINE_MS) =>
  Promise.race([work, new Promise((_, reject) => setTimeout(() => reject(new Error("timed out")), ms).unref())]);

const fetchImage = async (url) => {
  const { body } = await request(url, {
    headersTimeout: DEADLINE_MS,
    bodyTimeout: DEADLINE_MS,
    // A hard ceiling whichever phase stalls, since a request timeout cannot interrupt a decode that
    // has already begun.
    signal: AbortSignal.timeout(DEADLINE_MS),
  });
  return loadImage(Buffer.from(await body.arrayBuffer()));
};

// The fallback for every failure, so it must never be the thing that fails. Fetched once and reused.
let defaultAvatar = null;
async function getDefaultAvatar() {
  if (defaultAvatar) return defaultAvatar;
  try {
    defaultAvatar = await withDeadline(fetchImage(DEFAULT_AVATAR));
  } catch {
    defaultAvatar = null;
  }
  return defaultAvatar;
}

// Handled separately on purpose: someone whose picture will not load is still in the guild and keeps
// their name.
async function resolveRow(guild, user) {
  let member = null;
  try {
    member = await withDeadline(guild.members.fetch(user._id), MEMBER_DEADLINE_MS);
  } catch {
    member = null;
  }

  let avatar = null;
  try {
    const avatarURL = member
      ? member.avatarURL({ extension: "png" }) || member.user.displayAvatarURL({ extension: "png" })
      : DEFAULT_AVATAR;
    avatar = await withDeadline(fetchImage(avatarURL));
  } catch {
    avatar = await getDefaultAvatar();
  }

  return { member, avatar };
}

// ⎯⎯ Row washes ⎯⎯ //

function drawWash(context, index, color) {
  const x = ROW.x;
  const y = ROW.top + index * ROW.step + ROW.inset;
  const wash = context.createLinearGradient(x, 0, x + ROW.width * 0.75, 0);
  wash.addColorStop(0, color);
  wash.addColorStop(1, "rgba(0, 0, 0, 0)");

  context.save();
  context.beginPath();
  context.roundRect(x, y, ROW.width, ROW.height, ROW.radius);
  context.clip();
  context.fillStyle = wash;
  context.fillRect(x, y, ROW.width, ROW.height);
  context.restore();
}

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

async function generateUserRankingsCanvas(interaction, users, highlightId = null) {
  const { canvas, context } = createHiDpiCanvas(WIDTH, HEIGHT);

  context.fillStyle = CARD.fill;
  fillRoundedRect(context, 0, 0, WIDTH, HEIGHT, CARD.radius);

  // The top three keep their soft wash; whoever ran the command gets the same idea in pink. Both sit
  // under the avatars and text.
  users.forEach((user, i) => {
    const rank = user.rankPosition || i + 1;
    if (rank <= PODIUM_WASH.length) drawWash(context, i, PODIUM_WASH[rank - 1]);
  });
  const mine = highlightId ? users.findIndex((user) => user._id === highlightId) : -1;
  if (mine !== -1) drawWash(context, mine, YOU_WASH);

  const resolved = await Promise.all(users.map((user) => resolveRow(interaction.guild, user)));

  for (let i = 0; i < users.length; i++) {
    const user = users[i];
    const rank = user.rankPosition || i + 1;
    const top = ROW.top + i * ROW.step;
    const y = top + (ROW.step - AVATAR.size) / 2;
    const baseline = y + AVATAR.size / 2 + 7;
    const { member, avatar } = resolved[i];

    if (i > 0) {
      context.fillStyle = DIVIDER.color;
      context.fillRect(DIVIDER.x, top, DIVIDER.width, 1);
    }

    context.font = font(18);
    context.fillStyle = CARD.label;
    context.fillText(`#${rank}`, 40, baseline);

    drawCircularImage(context, avatar, AVATAR.x, y, AVATAR.size);

    // Anyone the guild could not resolve has left, so there is no name left to show for them.
    context.fillStyle = "#ffffff";
    const name = member ? displayNameOf(member, "Unknown Member") : user.username || "Unknown Member";
    context.fillText(fitText(context, name, NAME_MAX_WIDTH), NAME_X, baseline);

    context.font = font(16);
    context.fillStyle = "#ffffff";
    context.fillText("Level:", LEVEL_X, baseline);
    context.fillText("EXP:", WIDTH - 115, baseline);
    context.fillStyle = CARD.number;
    context.fillText(`${user.level}`, WIDTH - 153, baseline);
    context.fillText(`${user.exp}`, WIDTH - 78, baseline);
  }

  // Create a discord attachment with the canvas
  return new AttachmentBuilder(await canvas.encode("png"), { name: "user-rankings.png" });
}

module.exports = { generateUserRankingsCanvas };

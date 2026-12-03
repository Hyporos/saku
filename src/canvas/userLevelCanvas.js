const { AttachmentBuilder } = require("discord.js");
const {
  CARD,
  font,
  createHiDpiCanvas,
  avatarFor,
  displayNameOf,
  fitText,
  drawCircularImage,
  drawTextRun,
  fillRoundedRect,
} = require("./canvasUtils.js");

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

const WIDTH = 600;
const HEIGHT = 150;
const AVATAR_SIZE = 120;
const TEXT_X = 160;
const BAR = { x: 160, y: 103, width: 405, height: 20, radius: 10 };
const GAP = "     ";

async function generateUserLevelCanvas(targetMember, user, requiredExp, rank) {
  const { canvas, context } = createHiDpiCanvas(WIDTH, HEIGHT);

  context.fillStyle = CARD.fill;
  fillRoundedRect(context, 0, 0, WIDTH, HEIGHT, CARD.radius);

  const avatar = await avatarFor(targetMember, 256);
  drawCircularImage(context, avatar, 20, (HEIGHT - AVATAR_SIZE) / 2, AVATAR_SIZE);

  context.font = font(24);
  context.fillStyle = "#ffffff";
  const displayName = fitText(context, displayNameOf(targetMember), BAR.width);
  context.fillText(displayName, TEXT_X, 44);

  // A thin pink line under the name
  context.beginPath();
  context.moveTo(TEXT_X, 54);
  context.lineTo(TEXT_X + context.measureText(displayName).width, 54);
  context.lineWidth = 2;
  context.strokeStyle = "rgba(255, 195, 197, 0.8)";
  context.stroke();

  // Past the last level in the table getRequiredExp returns Infinity, which used to print literally
  // as "EXP: 4200/Infinity" and left the bar empty. A maxed out card reads MAX and fills.
  const maxed = !Number.isFinite(requiredExp) || requiredExp <= 0;
  const progress = maxed ? 1 : Math.min(1, Math.max(0, user.exp / requiredExp));

  context.font = font(18);
  const expText = maxed ? "MAX" : `${user.exp}/${requiredExp}`;
  drawTextRun(
    context,
    [["Level: "], [String(user.level), true], [`${GAP}EXP: `], [expText, true], [`${GAP}Rank: `], [String(rank), true]],
    TEXT_X,
    79
  );

  context.fillStyle = "#36383f";
  fillRoundedRect(context, BAR.x, BAR.y, BAR.width, BAR.height, BAR.radius);
  context.fillStyle = CARD.number;
  fillRoundedRect(context, BAR.x, BAR.y, BAR.width * progress, BAR.height, BAR.radius);

  // Create a discord attachment with the canvas
  return new AttachmentBuilder(await canvas.encode("png"), { name: "user-level.png" });
}

module.exports = { generateUserLevelCanvas };

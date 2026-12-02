// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
// How Saku looks in Discord, written once so a change is one line.

// The panel's own colours (apps/webapp/tailwind.config.js), copied here because the bot is deployed on
// its own. tests/brand.js fails when a value here no longer matches the panel's token of the same name.
const PANEL_COLORS = {
  panel: "#222328", // the level card and leaderboard picture
  accent: "#FFC3C5", // Saku pink: every message members see, and the numbers on the pictures
  success: "#669A68", // staff log: a member joined
  "danger-text": "#CA7272", // staff log: a member left; problems (latency down, the wall of shame)
  lavender: "#E4C6FF", // staff log: a nickname changed
};

const toInt = (hex) => Number.parseInt(hex.slice(1), 16);

// Embed and panel accent colours, as Discord takes them (decision 52, Panel colours).
const ACCENT = toInt(PANEL_COLORS.accent);
const SUCCESS = toInt(PANEL_COLORS.success);
const DANGER = toInt(PANEL_COLORS["danger-text"]);
const LAVENDER = toInt(PANEL_COLORS.lavender);

// The small Saku picture beside every embed footer. It moves to the webapp's host once Brian sends the
// pictures (decision 28).
const SAKU_ICON = "https://cdn.discordapp.com/attachments/1147319860481765500/1149549510066978826/Saku.png";

module.exports = { PANEL_COLORS, ACCENT, SUCCESS, DANGER, LAVENDER, SAKU_ICON };

const fs = require("node:fs");
const path = require("node:path");
const { PANEL_COLORS, ACCENT, SUCCESS, DANGER, LAVENDER } = require("../src/config/brand.js");

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
// Saku's colours in Discord are the panel's own (decision 52). brand.js keeps a copy, since the bot is
// deployed on its own; this fails when a copy no longer matches the panel's token of the same name.
//
// Run: node tests/brand.js

let failed = 0;
const check = (name, ok, detail = "") => {
  console.log(`${ok ? "pass" : "FAIL"}  ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failed++;
};

const config = fs.readFileSync(path.join(__dirname, "../../webapp/tailwind.config.js"), "utf8");
const colors = config.slice(config.indexOf("colors: {"), config.indexOf("spacing:"));

// "panel: "#222328"" at the top level, or "text: ..." inside "danger: { ... }" for "danger-text"
function token(name) {
  const [group, key] = name.includes("-") ? name.split("-") : [name, null];
  if (!key) {
    const flat = colors.match(new RegExp(`\\n\\s*${group}: "(#[0-9A-Fa-f]{6})"`));
    if (flat) return flat[1];
    const nested = colors.match(new RegExp(`\\n\\s*${group}: \\{[^}]*?DEFAULT: "(#[0-9A-Fa-f]{6})"`));
    return nested?.[1] ?? null;
  }
  return colors.match(new RegExp(`\\n\\s*${group}: \\{[^}]*?\\n\\s*${key}: "(#[0-9A-Fa-f]{6})"`))?.[1] ?? null;
}

for (const [name, value] of Object.entries(PANEL_COLORS)) {
  const panel = token(name);
  check(`${name} matches the panel`, panel?.toLowerCase() === value.toLowerCase(), `bot ${value}, panel ${panel}`);
}

check("the embed colours are read from the same values", ACCENT === 0xffc3c5 && SUCCESS === Number.parseInt(PANEL_COLORS.success.slice(1), 16) && DANGER === Number.parseInt(PANEL_COLORS["danger-text"].slice(1), 16) && LAVENDER === Number.parseInt(PANEL_COLORS.lavender.slice(1), 16));

console.log(failed ? `\n${failed} failed` : "\nall passed");
process.exit(failed ? 1 : 0);

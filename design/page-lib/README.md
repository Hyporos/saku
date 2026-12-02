# Saku page library

Last updated: 2026-12-02

The parts every pick round for Saku shares (the `pick-round` skill; settings in `.claude/design-loop.json`). It started from the design-loop kit's empty library (`.claude/skills/design-loop-kit/kit/templates/lib/`).

- `tokens.css`: Saku's colours, shape, depth and motion from `apps/webapp/tailwind.config.js` and `apps/webapp/src/lib/tokens.ts`: background `#292A30`, panel `#222328`, tertiary `#C2C2C2` (the dim text), accent `#FFC3C5`, green `#669A68` (done), red `#CA7272`, lavender `#E4C6FF`, Karla, the three radii, the two shadows, the Crisp durations (120, 150 and 200ms, the graph's 300ms) with one curve, and the icon line weight 1.75. White is the body text, as in `apps/webapp/src/global.css`. The raised (`#2F3037`) and line (`#3A3B42`) values are not webapp tokens; they are a step lighter than the background, for page chrome only.
- `lib.css`, `lib.js`: empty starters. When a picked screen is built for a round, move it here so the next round starts from it.
- `icons.json`: the panel's icons, name to the inner SVG of Lucide's 24 by 24 drawing (taken from react-icons' `lu` pack, the same drawings `apps/webapp/src/components/icons.tsx` uses), drawn at stroke 1.75. Add each icon a round needs the same way; Discord's mark is a filled brand mark and is not here.

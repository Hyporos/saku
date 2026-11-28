# Saku page library

Last updated: 2026-11-28

The parts every pick round for Saku shares (the `pick-round` skill; settings in `.claude/design-loop.json`). It started from the design-loop kit's empty library (`.claude/skills/design-loop-kit/kit/templates/lib/`).

- `tokens.css`: Saku's colours and font from `apps/webapp/tailwind.config.js`: background `#292A30`, panel `#222328`, tertiary `#C2C2C2` (the dim text), accent `#FFC3C6`, Karla. White is the body text, as in `apps/webapp/src/global.css`. The raised (`#2F3037`) and line (`#3A3B42`) values are not webapp tokens; they are a step lighter than the background, for page chrome only.
- `lib.css`, `lib.js`: empty starters. When a picked screen is built for a round, move it here so the next round starts from it.
- `icons.json`: empty. The webapp's icons are Font Awesome through `react-icons` (`react-icons/fa`, one `fa6`); add each icon a round needs, name to the inner SVG of its 24 by 24 drawing, from that package.

# Page library

The project's own phone parts, shared by every round: `dl new` points a round at it (config `page.lib`), and `dl build` adds it to the page. Unused CSS rules and icons are dropped from each page, so the library can hold everything.

- `tokens.css`: the page colours (`--pg-*`), the phone size (`--phone-w`, `--phone-h`, `--wem`) and the phone's tokens on `.app`.
- `lib.css`: the project's components, in `em` inside `.app`.
- `lib.js`: screens and parts as functions (`var LIB = {...}`), used from a round's `screen.js` or snippets. Icon names written out in full (`ic("gear")`, never `ic("ge"+x)`), so the slimming keeps them.
- `icons.json`: the project's icons, name to the inner SVG of a 24 by 24 icon, from the official package.

Grow it as rounds are picked: when a picked screen is built for a round, move it here so the next round starts from it.

# The page kit

One engine for every pick page. A round folder holds only what is new (a short `page.json`, a snippet per option or a small `screen.js`); the kit draws the rest: phones that scale as one, the three switches (Slow motion, the platform's still-mode name, Vibration), the picks bar with notes, saving and "Copy my picks", option tabs with swipe on phones, options side by side with "All at once" on desktop, and motion helpers that honour all three switches.

`dl` is `node .claude/skills/design-loop-kit/scripts/dl.js`.

## Start, build, check

```
dl new <scratch>/my-round --title "Sheet motion"     # or --from <last round>, --kind static | names
dl build <scratch>/my-round                           # writes <file> from page.json
dl check <scratch>/my-round/sheet-motion.html         # 320, 390, 1280
dl watch <scratch>/my-round/sheet-motion.html --modes normal,still
```

The build refuses a page.json with missing parts, a question without exactly one recommended option, an option phone with nothing to show, a closing script tag inside a script, and a script that does not parse. It drops CSS rules and icons the page never uses and prints the size.

## Templates (`templates/`)

- `motion`: phones driven by `screen.js` (a sheet opening three ways, a press look two ways, a "Built like this" row).
- `static`: no code: each option's phone is a snippet in `options/` (looks, colours, words).
- `names`: cards without phones, a like on each, one pick.
- `lib`: a starter page library for a project (below).

## page.json

| Field | What |
| --- | --- |
| `title` | two to four words; the tab title and the start of the copy line |
| `key` | one per page: where picks are kept in the browser and in the hub (`picks/<key>`) |
| `file` | the output name when the build gets no second argument |
| `eyebrow`, `h1`, `lede` | the top of the page; `lede` is a string or a list of short paragraphs (HTML allowed) |
| `font`, `fontWeights` | a Google Fonts family for the page |
| `back` | the link to the hub index (`index.html`), or `false` |
| `lib` | the project's page library folder (`dl new` fills it from the config) |
| `phone` | `swipe` (default: one option at a time on phones, tabs above) or `stack` |
| `slowFactor`, `stillName`, `stillHint` | Slow motion's factor (4); the still-mode switch's name, as the platform calls it |
| `quick`, `standard`, `stillFade`, `ease` | durations in ms and the curve the helpers use |
| `buzzes`, `buzzLine` | `{name: [vibrate pattern ms]}` (leave out to hide Vibration); one line about them |
| `questions` | `[{id, title, lede, play, caption, land, frame, like, pickLabel, html, file, opts}]` |
| `opts` | `[{id, name, idea, recommended, li, html, file, caption, land, play, frame}]` |
| `built` | rows with one obvious answer, under "Built like this": `[{id, name, li, play, html, file}]` |
| `picked` | `{questionId: optionId}` once the owner picks: marks it "Picked" |
| `save` | `false` to keep picks out of the hub's db |
| `iconStroke` | stroke width for the icons (1.5) |
| `keepClasses`, `keepIcons`, `slim` | what slimming must keep; `slim: false` to skip it |
| `budgetKB` | the size the build and check warn above (120) |

Per question: exactly one option carries `recommended`, its one short line on why (`"recommended": "Reads at a glance on a small phone"`). The page shows a Recommended tag on that option and the line under its idea, and the phone tab says "recommended" to screen readers; the build and `dl check` fail a question with none or two. `play` is `[[action, label], ...]` (buttons under each phone, and "All at once" on desktop); `frame: false` makes cards without phones; `like: true` adds a like to each option; `html` or `file` gives every option the same phone, which an option's own `html` or `file` replaces.

## Snippets

An option's phone can be plain HTML: `"file": "options/A.html"` or `"html": "..."`. Inside, `{{ic:name}}` (or `{{ic:name extra-class}}`) becomes the icon's SVG. Snippets use the project's components from its page library or `own.css`, in `em`.

## screen.js and the helpers

`var SCREEN = {build, init, play, reset}`, each optional. `build(F)` returns a phone's HTML (when it has no snippet), `init(F)` wires it, `play(F, action)` runs a moment from a play button, `reset(F)` puts it back when a switch changes. `F`: `F.id`, `F.q` and `F.o` (the question and option it shows), `F.spec` (its option from page.json), `F.root`, `F.ui`, `F.tm` (timers), `F.S` (your state). Phones of other questions use a default for the questions they do not show.

`DL` (core.js): `op(el, to, ms)` fades from wherever it is; `opT(el, to, startTransform, ms)` fades and moves; `move(el, keyframes, ms)`; `swap(a, b, ms)` one part out, another in, in the same spot; `later(F, fn, ms)` a timer that Slow motion stretches and a switch clears; `buzz(name)`; `G.still`, `TS()`; `ic(name)`; `QK`, `ST`, `EA`. In still mode `op` becomes the linear `stillFade` and the moving helpers keep only the fade. `?slow=10` on the URL forces a factor.

Controls inside a phone that drag sideways set `touch-action: none`, so a drag is not taken as a swipe to the next option.

## The page library

A folder in the project (config `page.lib`; start from `templates/lib`) with `tokens.css`, `lib.css`, `lib.js` (`var LIB = {...}`, loaded after core.js and before screen.js) and `icons.json`. Every round includes it; slimming drops what a page does not use. Shared screens live here once instead of in every round.

## Icons

`icons.json` holds a few Tabler outline paths (MIT licence, tabler.io); the library's and the round's own `icons.json` are merged over it. Take paths from the official package, never draw them. Write icon names in full in code.

## Files

`head.html`, `body.html` (the shell), `chrome.css` (the page around the phones), `phone.css` (the frame and a few neutral parts), `core.js` (state, switches, helpers, tabs, picks, saving), `build.js` (`build.sh` calls it).

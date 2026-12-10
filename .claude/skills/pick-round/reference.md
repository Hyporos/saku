# Pick round: detail

Load a section only when the step needs it.

## What the checks cover

`dl check` (check-page.js), at 320, 390 and 1280 wide: sideways scroll, anything spilling out of its card or phone, cut-off text, phones not visible or with nothing in them, console errors, scripts that do not parse, a pick pressed by its own locator (and not covered by the picks bar), the copy line, the picks saved to a stand-in for the hub's db, the option tabs showing one option at a time on a phone, the still-mode switch, exactly one Recommended option per question, the page size against its budget, and page controls under 44px (a warning). Decorative parts allowed past their box go in `--ignore`, never a real overflow.

`dl watch` (watch-frames.js) traces every element of each phone while each play button runs, in page time, and names in words: snaps, shown or hidden with no fade, resizes while shown, two copies on top of each other, text over text on one surface, blank frames, movement in still mode, and where each thing enters from or leaves to. A whole page takes a minute or two. It does not judge taste: read the "Moves" lines against each option's description. With frames (no `--no-frames`) it also saves every frame at 10x slow and `sheet.png`.

A control inside a phone that is not a play button (a shutter to hold, a wheel to drag): `dl watch page.html --target "#f-q1A [data-shutter]" --action hold --hold 1200`.

A repeated item (each new shot, each new value) must look different from the last, or the change cannot be seen: the trace cannot judge that, so check it on the frames.

`dl review <folder>` runs both on every page and writes one `review.md`: the cheap first read of a batch. A mid model reads it and the flagged sheets; the strongest model is only needed for what it flags.

## Real values

Only values the product really has or a project doc gives (the config's `realValues` doc first). A derived figure only with its working shown on the page ("assumes about 24 MB per file"). Never a state the platform or hardware cannot report. Say on the page what is a stand-in and what the round decides.

## Option text

A letter and a name ("B Rise"), one line on the idea, up to three bullets on how it works and what it costs. The recommended option's line on why says what tips it, in a dozen words or so, not a restatement of its idea. The same names, units and verbs the product uses. Persona words only beside a plain label. No em dashes when the config says so.

## The page library

Config `page.lib` points at a folder in the project holding its phone parts (tokens.css, lib.css, lib.js, icons.json; start from `.claude/skills/design-loop-kit/kit/templates/lib`). Every round builds on it, and unused rules and icons are dropped from each page, so it can hold everything. When a picked screen is built for a round, move it into the library so the next round starts from it.

## The taste file

Config `docs.taste`, started from [taste-template.md](taste-template.md). One line per lesson, grouped, newest last in each group; the owner's words where they gave them. Keep it under about 4 KB: merge lines that say the same thing.

## PC mode

When the config's `mode` is `pc` (or `auto` outside a cloud session):

- With a companion command (`pc.companion`): start a session, write the screen as its fragment, hand the owner the full URL, read the clicks from its events, stop the server once picked. Live previews of the real app stay behind its preview attribute.
- Without one: build the same page, serve its folder with `python3 -m http.server <free port> -d <dir>` (never a port in `pc.neverUsePorts`), open it with `pc.open`.
- Phone and desktop on the same screen for every option.

## The fidelity pass

```
Fidelity pass: <component or screen> against <round and page link>
- <pick 1>: matches
- <pick 2>: differs: <how>; why: <must change because ...>; fix or OK?
- <pick 3>: missing: <what>; planned for <when>
Not in the mockup, added: <each addition, in the pick's style, and why>
```

Compare the built thing beside the pick at the same size (390 wide, plus every size the config lists), in normal and still mode. "Close" is not "matches". The owner's stated wording beats a mockup's text. Every "differs" or "missing" is fixed or OK'd by the owner; an OK that changes a pick goes in the decisions doc.

## Script safety

The build refuses a literal closing script tag inside a script and a script that does not parse (an unescaped apostrophe in a single-quoted string is the usual cause: put prose in double quotes). Icon names are written out in full (`ic("gear")`, never `ic("ge"+x)`), and classes built in code keep their start joined to a quote (`"c3"+k`), so slimming keeps them; otherwise list them in `keepClasses` / `keepIcons`.

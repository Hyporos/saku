---
name: pick-round
description: Use when the owner has to choose a look, control, state, screen, wording, motion or brand item, or when a pick comes back, or when UI is built from a pick. Builds one page of live phone options from a short page.json, checks it with scripts, files it in the hub, records the pick as a numbered decision the same day, and holds the build to the pick (fidelity pass).
---

# Pick round

`dl` below is `node .claude/skills/design-loop-kit/scripts/dl.js`. Settings: `.claude/design-loop.json` (fields in `.claude/skills/design-loop-kit/README.md`). Detail, only when needed: [reference.md](reference.md); the page format: `.claude/skills/design-loop-kit/kit/README.md`.

## 1. Before you build

1. Read the project's taste file (config `docs.taste`) first: picks and lessons the first draft must already follow.
2. Know the question: its gap item, every pick it builds on, what waits on the owner. Never decide or show as picked anything under the open-decisions heading.
3. Collect the real values the page may show (config `docs.realValues`). Nothing else goes on it: a number with no source is a dash.
4. Cloud mode: load the `artifact-design` skill once per session.

## 2. Write the round

`dl new <scratchpad>/<round> --title "<two to four words>"` (add `--from <last round>` for a follow-up, `--kind static` for looks and words, `--kind names` for names). It fills in the project's tokens, fonts, still-mode name, buzzes and its page library.

Then write only what is new: `page.json` (questions and options), one snippet per option in `options/` or the moments in `screen.js`. A screen the project already has comes from its page library, not a copy. Each option: a letter, a name, one line on the idea, at most three bullets, plain words, no decision numbers.

Every question marks exactly one option as Recommended, with one short line on why: `"recommended": "<why>"` on that option. Never a question without one (owner, 2026-12-10). The page shows it as a Recommended tag on that option; the build and `dl check` fail a question with none or two.

An option changes only its own part: every other part of its frames is the screen as built today, plus what the owner already picked, never another question's unpicked options. One frame per screen and state, no scrolled copies.

## 3. Check it (scripts first, eyes last)

1. `dl build <round>` then `dl check <page.html>`: must print `passed`.
2. Motion: `dl watch <page.html> --modes normal,still`; read `report.md`. For each run marked "look", and for each "Moves" line that does not match its option's words, record frames: `dl watch <page.html> --target "<play button or control>"` and look at that run's `sheet.png`. Fix, rebuild, rerun.
3. Read the page once as the owner would: each option against its own words and the rest of the design (one name, icon and unit per thing).

## 4. Show it

Cloud: add the page to the hub (`hub` skill) and send the owner one line: the hub link and the question. PC: serve it ([reference.md](reference.md#pc-mode)). Several rounds at once: one agent and one folder each, published as each finishes.

## 5. When the owner picks

1. Get the picks: from the hub's saved picks (`hub` skill) or the line the owner pastes.
2. Same day: a numbered decision (what, why in their words, rejected options, the page link), re-reading the end of the decisions doc first.
3. Set `"picked"` in page.json, rebuild, republish; hub row to Done; Master Index row to `done`.
4. Update every doc the pick changes; grep for words of anything it replaces. New gaps or clashes go in the gaps doc; tell the owner new ones in one line.
5. If the pick, or a correction the owner made, teaches something general, add one line to the taste file.

## 6. Building from a pick

The build matches the pick exactly; deviate only where it must, and list every difference in a fidelity pass ([reference.md](reference.md#the-fidelity-pass)).

## Models

The page code and the final call: the strongest model. Reading `review.md`, reports and screens: a mid model. Running builds and checks and reporting: the smallest. Don't redo a check a subagent quoted.

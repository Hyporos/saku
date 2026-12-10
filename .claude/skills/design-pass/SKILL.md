---
name: design-pass
description: Use when the owner asks for a pass over the whole app on one theme (all the motion and feedback, all empty and error states, every sound or buzz, all the wording). Lists every moment, picks a style first, builds the screen rounds in parallel, moves each settled row into the project's doc, and deletes the working list when the pass is done.
---

# Design pass

A whole-app pass on one theme, through pick rounds (`pick-round` skill), filed in the hub (`hub` skill). Settings: `.claude/design-loop.json`. `dl` is `node .claude/skills/design-loop-kit/scripts/dl.js`.

## 1. List every moment

Write the working list in the docs folder (for motion: `motion-moments.md` beside the motion doc), from [moments-template.md](moments-template.md): one row per moment, screen by screen, app-wide first, with its trigger, what exists or is decided (cite it), and what it needs. Missing a moment is the costly mistake: walk every screen, every state (empty, loading, error, offline, first run, permission denied, long text, small phone) and every control. Give the walk to a mid model per area; the list's author merges.

Each row ends in one of: **Owner, round N** (more than one good answer: live options on round N), **Style** (the picked style gives one answer: shown once as "Built like this"), **Decided** (a pick says it: cite it), **Platform** (the OS draws it). End with totals per class and the list of rounds; add the list to the doc map while it exists.

## 2. Pick a style first

One round of two to four whole styles, each on the same few moments. Record the pick as a decision, and in the taste file, before any screen round.

## 3. Screen rounds, in parallel

Every question in these rounds recommends one option (`pick-round` step 2). One round per screen area from the "Owner" rows, plus "Built like this" for its "Style" and "Decided" rows. One agent and one folder each (`dl new <folder> --from <last round>`), each brief giving its rows, the style decision, and the checks. Shared screens go in the project's page library first, so each round writes only its moments.

When all are built: `dl review <folder of pages>` once, and a mid model reads `review.md` and the flagged runs; the strongest model fixes only what it flags. Publish each page as it passes; one line per page to the owner, who sees them one at a time.

## 4. As each round is picked

1. A numbered decision the same day (the `pick-round` close-out).
2. Move every settled row of that round out of the list into the theme's doc, in its format (motion: with its still-mode row). Mark them done in the list.
3. A new moment found while building goes into the list, not straight into a page.

## 5. Close the pass

No row open: check the theme's doc against the list's totals, delete the list and its doc map entry, record the pass as done in the decisions doc and the handoff, and run the `audit-pass` skill over what it touched.

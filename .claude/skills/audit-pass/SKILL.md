---
name: audit-pass
description: Use when the owner asks to check the design or docs for problems ("audit", "check everything is consistent", "what's left"), after a batch of picks or a design pass, and before a build phase or launch. Finds clashes, gaps and stale references across docs, decisions and pages, settles what agents may settle, and gives the owner one "what's left" page.
---

# Audit pass

Settings: `.claude/design-loop.json`. Read big files in line ranges. Sweeps write nothing; only the last step edits.

## 1. Sweep (mid model, one area each, a short report each)

1. **Inconsistent:** two names for one thing, one icon for two meanings, units or verbs that differ for the same thing, two docs with different rules, a page that differs from its decision.
2. **Gap:** a screen or state with no pick (empty, loading, error, offline, first run, permission denied, long text, smallest phone, landscape where allowed, still mode, screen-reader labels), a control with no pressed or disabled look, a flow with no way back or stop.
3. **Impossible:** a state the platform or hardware cannot report, a value with no source.
4. **Stale:** links to files or anchors that no longer exist, decision numbers out of range or replaced, words from a replaced decision (grep them), a hub row or Master Index state that is wrong.
5. **Open decision touched:** anything treating an item under the open-decisions heading as decided.

Pages: `node .claude/skills/design-loop-kit/scripts/dl.js review <folder of pages> --no-watch` gives the layout and pick checks for all of them in one `review.md`.

## 2. Sort

- **Agents settle** (one clear answer: a typo, a dead link, a doc lagging a recorded decision, a default the design rules give): fix it in the doc that owns the rule.
- **Needs the owner** (more than one good answer, an open decision, anything that changes what they see or pay): one line each in the gaps doc.
- **Needs a device check:** a check request in the reminders, with exact steps and the result line to send back.

## 3. What's left, for the owner

One page (in the hub under To view, or a local page on the PC), plain words, grouped: To pick (with the round that will ask it), To decide, To check on the device, Agents will do. Then one line to the owner: the link and how many need them.

## 4. Close

Fixes in one change, "Last updated" dates bumped; a rule from repeated findings goes in the mistakes doc, a taste lesson in the taste file; the handoff names what is left.

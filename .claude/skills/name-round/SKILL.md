---
name: name-round
description: Use when the owner wants names for an app, product, feature or brand. Gathers candidates, checks each (.com and .app by RDAP, web and stores, the US trademark register), gives tap-to-check EU and WIPO links, never calls a name clear before those are in, and shows the finalists on the real graphics before the pick.
---

# Name round

A pick page of name cards, each checked as far as an agent can. Build it with the `pick-round` steps from the names template: `node .claude/skills/design-loop-kit/scripts/dl.js new <folder> --kind names` (cards with a like each and one pick; the copy line and saved picks carry both). Card fields and link formats: [reference.md](reference.md).

## 1. Ideas

Unless the owner has said, ask in one message what the name must say, words to avoid, and the languages and markets that matter. Then gather 40 to 60 candidates, grouped by source (plain English, Latin, Greek, other languages, coined): the meaning with its source (a dictionary, never a guess), how to say it, one line on why it fits. A mid model can gather; the checks below are scripted.

## 2. Check each one, before it is shown

1. Domains from the registries: `.claude/skills/design-loop-kit/scripts/rdap.sh --links <names...>` (free, taken or unknown; with the date).
2. Apps and brands: a web search and the app stores, for each name and close spellings.
3. The US trademark register, for live marks in the product's classes (an app: 9 and 42).
4. The EU (TMview) and WIPO registers block automated searches: never get round that. Each card carries the two links `--links` prints; the owner's check is the result.
5. Privacy: no personal detail in any request to an outside service; a generic user agent.

Each group recommends one name (`pick-round` step 2), never one marked Avoid. Verdict per name: **Clear** (nothing in the way found so far), **Caution** (something nearby: say what), **Avoid** (a real clash). Never clear for good, or picked as clear, before the owner's EU and WIPO checks. Dropped names go in a "Left out" list with the reason. End the page with a "How checked" line (sources and date).

## 3. Finalists on the real graphics

Before the final pick, show two or three finalists where the name will live, in the owner's picked mark, type and feel: store graphic, splash, home screen icon and label, title bar. The lockup aligns by the ink (the mark's top and bottom with the cap height and the slogan's baseline), not the box.

## 4. When the owner picks

A numbered decision with the checks and their dates, including the owner's EU and WIPO results; then the `pick-round` close-out. Grep the project for the old working name and fix every hit in the same change.

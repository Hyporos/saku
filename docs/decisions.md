# Decisions

Last updated: 2026-12-01

What was decided for Saku, why, and what was rejected. Numbered, newest at the bottom; never renumber. Anything waiting on Brian goes under [Open decisions](#open-decisions) at the end: agents never decide those, and never treat one as picked.

Decision 1 is the 2026-11-28 workflow change. Decisions 2 to 8 were written down the same day from choices the repo already recorded; decisions 9 to 33 are Brian's calls on the audit. Decisions 34 and 35 came after, from his hosting and archived characters requests; 36 to 42 are his answers on the Saku next steps and Hard to read text pages; 43 is the 2026-12-01 rule for small inconsistent details.

## How to add one

1. Re-read the end of the last part, so the number is the next free one. When several agents work at once, the main session hands out the numbers.
2. Add it at the end of the last part in `decisions/`:
   - Heading: `### N. Title (YYYY-MM-DD)`, the title saying what was decided in a few plain words.
   - What was decided, in a short paragraph or bullets.
   - *Why:* in Brian's words where he gave them. *Rejected:* the options not taken, when there were any.
   - `Mockup:` the pick page link, when there is one. `Replaces decision N` / `Replaced by decision N`, written in both entries.
3. Commit it as `Decision N: <title>`, with every doc and comment the decision changes.

A pick from a pick round becomes a decision the same day (the `pick-round` skill). An answered open decision leaves the list below and becomes a numbered one.

## Parts

Decisions are split by number range to keep each file under about 20 KB. Each keeps its number and heading; new ones go at the end of the last file, and this list gets the new range.

1. [Decisions 1 to 8](decisions/1-to-8.md): from "One rules file, the guard and the design loop" to "Birthdays are stored as a month"
2. [Decisions 9 to 33](decisions/9-to-33.md): Brian's 25 calls on the 2026-11-28 audit, from "Private chat stays out of public replies" to "Saku gets its own project in the Master Index"
3. [Decisions 34 on](decisions/34-on.md): from "The webapp can run on Sparked Host, in the same process as the bot" to "Small inconsistent details are fixed to match, missing states are built to match, and only what changes the whole look is asked"

## Open decisions

Brian answered the audit (decisions 9 to 33) and the next steps and contrast pages (decisions 36 to 42) on 2026-11-28. Still his, in one line each:

- **Ten pick rounds for the whole-panel design pass** (asked 2026-12-01; the list is [design-moments.md](design-moments.md)), in the Saku hub (https://claude.ai/artifact/94jmRq8VCefFbJ2CP6MMYS), in the order to answer them. What is built stays until he picks, and a pick becomes a numbered decision the same day. The first four come first, because the rest hang on them: the whole look, the brand, the type and icons, and how things move.
  1. **The whole look** (`saku-look-2026-12`): the background, surfaces, edges, shadows and scrims; what "it worked" looks like.
  2. **Saku's brand** (`saku-brand-2026-12`): the logo and name in the header; the login page; the link preview when sakubot.com is shared.
  3. **Type and icons** (`saku-type-2026-12`): the font in the panel and on the level card; the icon set; the weight of titles; icons in dialogs (in a tinted circle, plain, or none).
  4. **How things move** (`saku-motion-2026-12`): how the whole panel moves; what loading looks like.
  5. **On a phone** (`saku-phone-2026-12`): a dialog on a phone; the header on a phone; filters on a phone.
  6. **Lists and tables** (`saku-lists-2026-12`): a table on a phone; the batch bar; ticking all.
  7. **Detail pages** (`saku-details-2026-12`): the header of a user and a character; saving a change on a character; names in tables.
  8. **The scanner** (`saku-scanner-2026-12`): the scanner on a phone; the counts after a scan; looking at a screenshot.
  9. **Saku in Discord** (`saku-discord-2026-12`): colours of Saku's messages; the level card and leaderboard picture; the culvert graph picture; /profile.
  10. **Discord replies** (`saku-replies-2026-12`): who sees Saku's replies; how a week is written; emoji and staff tags.
- **Four pick rounds built on 28 November**, in the same hub, for parts of the panel that were built without one. What is built stays as it is until he picks: **Archived characters** (the Active and Archived switch, an archived row on a phone, Restore and the days left, the empty view; `picks/saku-archived-2026-11`), **Member dashboard** (the top of the page, several characters, past scores, no character linked; `picks/saku-dashboard-2026-11`), **Small states** (undo after a delete, field states around the grey 35% edge he chose, the bees only page, the reset note on Scheduled Tasks; `picks/saku-states-2026-11`) and **Words** (what Saku says at the chat limits, the unlink and delete user confirms; `picks/saku-words-2026-11`).
- The number of chat turns a member may have a day, if he wants one other than 30: 30 is only the number left in place ([decision 36](decisions/34-on.md#36-the-chat-ceiling-is-2-dollars-a-day-and-30-turns-stays-2026-11-28)).
- What the Sparked Host panel offers, still unconfirmed from here: the start command or file, shell commands in the console, the port, the reverse proxy and its https, the plan's memory, a second program ([decision 34](decisions/34-on.md#34-the-webapp-can-run-on-sparked-host-in-the-same-process-as-the-bot-2026-11-28); the questions are in the [Reminders](reminders.md#reminders)).

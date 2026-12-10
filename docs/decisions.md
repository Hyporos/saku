# Decisions

Last updated: 2026-12-10

What was decided for Saku, why, and what was rejected. Numbered, newest at the bottom; never renumber. Anything waiting on Brian goes under [Open decisions](#open-decisions) at the end: agents never decide those, and never treat one as picked.

Decision 1 is the 2026-11-28 workflow change. Decisions 2 to 8 were written down the same day from choices the repo already recorded; decisions 9 to 33 are Brian's calls on the audit. Decisions 34 and 35 came after, from his hosting and archived characters requests; 36 to 42 are his answers on the Saku next steps and Hard to read text pages; 43 is the 2026-12-01 rule for small inconsistent details; 44 to 57 are his picks on the fourteen design rounds (2026-12-02); 58 is his PC's /culvert merge and /chat logging, carried over; 59 his PC's tagged logger; 60 removing the channel latency monitor; 61 Saku's memory of members and its channel; 62 his rule that every pick question has one Recommended option.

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
3. [Decisions 34 to 43](decisions/34-on.md): from "The webapp can run on Sparked Host, in the same process as the bot" to "Small inconsistent details are fixed to match, missing states are built to match, and only what changes the whole look is asked"
4. [Decisions 44 to 50](decisions/44-on.md): the whole look and done is green, brand, type and icons, motion, on a phone, lists, detail pages
5. [Decisions 51 to 61](decisions/51-on.md): the scanner, Saku in Discord, Discord replies, archived characters, the member dashboard, small states, words, the /culvert merge and /chat logging, Saku's memory
6. [Decisions 62 on](decisions/62-on.md): every pick question has one Recommended option

## Open decisions

Brian answered the audit (decisions 9 to 33), the next steps and contrast pages (36 to 42) and the fourteen design rounds (44 to 57). Still his, in one line each:

- **The member dashboard's two unpicked questions:** past scores and no character linked stay as built until he picks (`member-dashboard.html` in the Saku hub; [decision 55](decisions/51-on.md#55-the-member-dashboard-leads-with-one-big-figure-and-the-name-is-the-picker-2026-12-02)).
- **One image he owes:** Saku's flat grey "no change" image, as a file; the mark in `/weekly` stays as it was until then ([decision 53](decisions/51-on.md#53-errors-are-only-you-a-week-is-written-nov-25-and-sakus-own-emoji-replace-phone-emoji-2026-12-02)).
- The number of chat turns a member may have a day, if he wants one other than 30: 30 is only the number left in place ([decision 36](decisions/34-on.md#36-the-chat-ceiling-is-2-dollars-a-day-and-30-turns-stays-2026-11-28)).
- What the Sparked Host panel offers, still unconfirmed from here: the start command or file, shell commands in the console, the port, the reverse proxy and its https, the plan's memory, a second program ([decision 34](decisions/34-on.md#34-the-webapp-can-run-on-sparked-host-in-the-same-process-as-the-bot-2026-11-28); the questions are in the [Reminders](reminders.md#reminders)).

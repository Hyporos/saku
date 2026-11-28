# Decisions

Last updated: 2026-11-28

What was decided for Saku, why, and what was rejected. Numbered, newest at the bottom; never renumber. Anything waiting on Brian goes under [Open decisions](#open-decisions) at the end: agents never decide those, and never treat one as picked.

Decision 1 is the 2026-11-28 workflow change. Decisions 2 to 8 were written down the same day from choices the repo already recorded; decisions 9 to 33 are Brian's calls on the audit. Decisions 34 and 35 came after, from his hosting and archived characters requests.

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
3. [Decisions 34 on](decisions/34-on.md): from "The webapp can run on Sparked Host, in the same process as the bot" to "Archived characters are a view of the Characters table, and Restore works from the panel"

## Open decisions

None. Brian answered all 25 on 2026-11-28 (decisions 9 to 33). Still his, in one line each:

- The two chat cap numbers (turns a member a day, dollars a day): placeholders until he gives them ([decision 10](decisions/9-to-33.md#10-chat-spending-gets-a-ceiling-2026-11-28)).
- Whether the Monster Park and weekly checklist posts should follow the game's reset instead of Toronto time: in summer they now fire an hour before it ([decision 21](decisions/9-to-33.md#21-every-scheduled-job-gets-the-americatoronto-zone-2026-11-28)). The host's own time zone was not given; he checks the next posts after the deploy.
- Asked on the Saku next steps page in the hub (https://claude.ai/artifact/94jmRq8VCefFbJ2CP6MMYS), with the two above: when `main` first moves; whether summaries stored before decision 9 are cleared; whether a user deleted from the Users tab should be restorable; whether members may read only their own characters through the site; whether his domain is on Cloudflare; whether Vercel stays once the host serves the site.
- Which options he picks for the hard-to-read text, once the pick page reaches him ([decision 24](decisions/9-to-33.md#24-hard-to-read-text-a-pick-round-first-2026-11-28)).

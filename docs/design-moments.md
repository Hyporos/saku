# Design pass: what is left

Last updated: 2026-12-02

The working list of the whole-panel design pass Brian asked for on 2026-12-01, cut down to the rows that are still open. The pass walked every screen, state and control of the panel and of Saku in Discord (229 moments in all, made with the `design-pass` skill). Every other row is settled and has moved into the doc that now owns it:

- Small inconsistent details and missing states were fixed or built to match ([decision 43](decisions/34-on.md#43-small-inconsistent-details-are-fixed-to-match-missing-states-are-built-to-match-and-only-what-changes-the-whole-look-is-asked-2026-12-01)).
- The ten rounds and the four older ones were picked on 2026-12-02 ([decisions 44 to 50](decisions/44-on.md) and [51 to 57](decisions/51-on.md)). Their rows went into [webapp-theme.md](webapp-theme.md), [webapp.md](webapp.md), [webapp-screens.md](webapp-screens.md), [bot.md](bot.md) and the new [motion.md](motion.md).
- Rows kept as built, rows a decision already answered and rows Discord or the browser draws needed no change.

The list is deleted when every row below is closed; then the pass is closed in the [handoff](handoff.md) and its row leaves [README.md](README.md).

## Open rows

| # | Moment | Where | What is left |
| --- | --- | --- | --- |
| A15 | Small corner radii | Checkbox, skeleton bars, view switch thumb, date picker chips, PreviousScore | These still use stray small radii (4px and `rounded-md`). Round 1 kept the look as built and the dashboard round is built, so they can now take the control radius. Fix. |
| L23 | Editing a row on a phone | ExceptionsTab, ScoreEditCells, the phone rows | Phone rows now exist ([decision 49](decisions/44-on.md#49-lists-on-a-phone-are-two-line-rows-ticking-all-can-take-every-matching-row-2026-12-02)). Editing a score's date on a phone is not checked: the drawer saves a score by its date, so it may need new save logic. Check, then build. |
| T25 | Time zone of the Action Log | ActionLogTab `formatTimestamp` | Still America/New_York with the header saying EST all year. Fix: America/Toronto through the zone helper, header "Date & Time", a bar note "Times are Toronto time" as on Scheduled Tasks. |
| M1 | Past scores and no character linked | Dashboard.tsx, PreviousScore.tsx | Not picked on the Member dashboard round ([decision 55](decisions/51-on.md#55-the-member-dashboard-leads-with-one-big-figure-and-the-name-is-the-picker-2026-12-02)); they stay as built, and so does the dashboard notice. Owner. |
| M2 | Graph colour on the dashboard | Graph.tsx | Always the raw `#FFBDD5`; Discord draws the member's own colour. Fix: line and fill in the character's graph colour (Saku Pink 255,189,213 by default) as /graph does, grid and axis from tertiary, tooltip "Score: 12,345" with the popover shadow. |
| X32 | Scheduled posts | scheduling/jobs.js, registry.js, checklist.js | Four shapes of post; their footers follow the embed footer rule of decision 43. Fix. |

## Totals

229 moments. Settled and moved: 223. Open: 6 (1 owner, 4 fix, 1 build or check).

# Every design moment in Saku

Last updated: 2026-12-01

Working list for the whole-panel design pass Brian asked for on 2026-12-01: every important part of the panel and of Saku in Discord, so that the look, the brand, the type, the motion and each screen are consistent all the way through. Made with the `design-pass` skill from a walk of five areas and a reading of Farwand's rounds. Deleted when the pass is done; settled rows move into [webapp-theme.md](webapp-theme.md), [bot.md](bot.md) and a new motion doc.

Sources: the panel's code (`apps/webapp/src`), the bot's code (`apps/bot/src`), [decisions.md](decisions.md) with decisions 24, 25, 28, 35 and 42, and the four rounds waiting in the Saku hub (Archived characters, Member dashboard, Small states, Words). Rows those rounds or decision 42 already answer are marked Decided and are not asked again.

How to read the last column:
- **Owner, round N**: more than one good answer and it matters; a live question on round N.
- **Style**: one answer, kept as built or given by a round's pick; shown once as "Built like this".
- **Decided**: a decision or a waiting round already says it (cited).
- **Fix**: a small or inconsistent detail, changed to the value most of the panel uses, without asking. Where a later round sets that value (radii, shadows, edges, durations), the fix puts it in one token and the round changes the token.
- **Build**: a missing state or moment whose form is obvious from its siblings; built to match them without asking.
- **Platform**: Discord, the browser or the system draws it.

## Parts

1. [App-wide](design-moments/1-app-wide.md): colours, type, shape, buttons, fields, dialogs, toasts, loading, empty and error states
2. [Page frame and screens](design-moments/2-frame-and-screens.md): header, login and brand, lists, detail pages, scanner, Action Log, Scheduled Tasks, member dashboard
3. [Motion](design-moments/3-motion.md): every animation and timer
4. [Saku in Discord](design-moments/4-discord.md): colours, graphs, cards, panels, controls, embeds, wording

## Rounds

Answered in this order: what everything else hangs on first.

1. **The whole look** (Look and theme; `saku-look-2026-12`): The whole look (background, surfaces, edges, shadows, scrims); What 'it worked' looks like. Rows A1, A2, A3.
2. **Saku's brand** (Brand; `saku-brand-2026-12`): Logo and name in the header; The login page; Link preview when sakubot.com is shared. Rows F1, F3, F6.
3. **Type and icons** (Type and icons; `saku-type-2026-12`): The font, in the panel and on the level card; Icon set; Weight of titles; Icons in dialogs (in a tinted circle as built, a plain icon, or none: added after the walk, because he rejected icons in filled circles on Farwand). Rows A8, X11, A10, A22.
4. **How things move** (Motion and feedback; `saku-motion-2026-12`): How the whole panel moves; What loading looks like. Rows N1, N2, N3, N4, N5, N6, N7, N8, N9, N10, N11, N12, A51.
5. **On a phone** (Shape and components; `saku-phone-2026-12`): A dialog on a phone; The header on a phone; Filters on a phone. Rows A43, F9, L33.
6. **Lists and tables** (Each screen; `saku-lists-2026-12`): A table on a phone; The batch bar; Ticking all. Rows L14, L15, L16.
7. **Detail pages** (Each screen; `saku-details-2026-12`): The header of a user and a character; Saving a change on a character; Names in tables. Rows P3, P4, L28.
8. **The scanner** (Each screen; `saku-scanner-2026-12`): The scanner on a phone; The counts after a scan; Looking at a screenshot. Rows T2, T11, T19.
9. **Saku in Discord** (Saku in Discord; `saku-discord-2026-12`): Colours of Saku's messages; The level card and leaderboard picture; The culvert graph picture; /profile. Rows X1, X5, X10, X26.
10. **Discord replies** (Saku in Discord; `saku-replies-2026-12`): Who sees Saku's replies; How a week is written; Emoji and staff tags. Rows X16, X38, L32, X33.

## Totals

Fixes and builds of 2026-12-01 are marked Done in the parts and recorded in [decision 43](decisions/34-on.md#43-small-inconsistent-details-are-fixed-to-match-missing-states-are-built-to-match-and-only-what-changes-the-whole-look-is-asked-2026-12-01). The rest wait on the ten rounds (owner rows), are kept as built (style), or are already decided; two rows are open for another reason (L23, N30), and a few done rows carry an "except" for a part that waits on a round.

| Class | Rows | Done |
| --- | --- | --- |
| Owner | 43 | 0 |
| Style | 29 | 0 |
| Decided | 16 | 0 |
| Fix | 107 | 104 |
| Build | 31 | 29 |
| Platform | 3 | 0 |
| All | 229 | 133 |

Open: 96 rows (43 owner, 29 style, 16 decided, 3 fix, 2 build, 3 platform).

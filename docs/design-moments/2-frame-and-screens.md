# Design moments 2: page frame and screens

Last updated: 2026-12-01

Part of [design-moments.md](../design-moments.md), the working list for the whole-panel design pass. Classes are explained there.

## Page frame and brand

| # | Moment | Where | What exists or is decided | Needs |
| --- | --- | --- | --- | --- |
| F1 | Logo and wordmark in the header | Header.tsx, assets/logo.webp | Logo 36/48 and 'Saku' in Karla 2xl/4xl, an h1, not a link | Owner, round 2 |
| F2 | Logo leads home | Header.tsx | Not a link | Build: logo and wordmark link to the person's home (admin or dashboard); the header's h1 becomes plain text so each page keeps one h1 |
| F3 | Login page | pages/Login.tsx | Card with logo, rule, one line, Discord button | Owner, round 2 |
| F4 | Login error in pink | Login.tsx | Accent box while every other error is red | Fix: bg-danger/10, border danger/30, text danger-text; card px-6 on a phone, px-12 from sm |
| F5 | Login after tapping the button | Login.tsx | No busy state | Build: the Discord button shows Button's loading spinner after the tap |
| F6 | Link preview when the site is shared | index.html | No og tags; Discord shows the bare link | Owner, round 2 |
| F7 | Tab title, home-screen icon | index.html, public/favicon.png | 'Saku' on every page; one 720 byte favicon; no apple-touch-icon or manifest | Build: per-page titles 'Characters · Saku'; apple-touch-icon and a manifest from logo.webp, background #292A30 |
| F8 | Header side padding moves by route | Header.tsx, Dashboard | Admin 32px, dashboard 48px, animated by transition-all | Fix: px-4 md:px-8 on the header and every page; transition-all removed |
| F9 | Header on a phone | Header.tsx, AdminPanel.tsx topbar | 80px header plus 56px topbar | Owner, round 5 |
| F10 | Account menu role | Header.tsx | Role icon on phone only | Fix: the role icon (shield or user, 12) shows on desktop too |
| F10b | Menu keys | Header.tsx menu, CharacterDetail three dots | No arrow keys; the character menu ignores Escape | Build: both menus: arrow keys move, Escape closes and returns focus, items take the focus ring |
| F11 | Admin sidebar | AdminSidebar.tsx | 220px, groups, active pink on a fill | Style |
| F12 | Refresh button gives no feedback | AdminSidebar.tsx | No busy state | Fix: Button loading while the refresh runs |
| F13 | Footer | Footer.tsx | '(c) 2024 Saku', 16px, TODO comments | Fix: year from the clock, text-sm; TODO comments removed |
| F14 | Bees only page | BeesOnly.tsx | On Small states | Decided |
| F15 | The guild's name | whole panel | 'a member of Saku' (decision 25) | Decided |
| F16 | Phone gutters | ListPanel px-6, UserDetail px-6, CharacterDetail px-4 md:px-6 | Three gutters | Fix: px-4 on a phone, px-6 from md, on list panels and detail cards |

## Lists

| # | Moment | Where | What exists or is decided | Needs |
| --- | --- | --- | --- | --- |
| L1 | List panel | ListPanel.tsx | Header, rule, filter bar, table, pagination; 760px tall on desktop | Style |
| L2 | Count while loading | SectionHeader (loading never passed) | Pill shows 0 then jumps | Fix: pass loading: the pill shows '…' (as the Active and Archived switch) with the 14px spinner |
| L3 | Add New on Characters | CharactersTab.tsx | Hand copy of SectionHeader's button | Fix: SectionHeader's create button, label 'Add New' as on Scores and Exceptions; the drawer title says Link Character |
| L4 | Search width | UsersTab, ExceptionsTab | max-w-xs on two lists, flex-1 on two | Fix: flex-1 |
| L5 | Clear the search | SearchInput.tsx | No clear X | Build: an X (12, tertiary/50, white on hover) when there is text; Escape clears too |
| L6 | Empty list wording | UsersTab, ScoresTab | Users never says 'matching'; Scores ignores the date filter | Fix: Users: 'No users matching "x"'; Scores with a date set: 'No scores for the week of <date>' |
| L7 | Page after a sort | UsersTab, CharactersTab | Stay on the page; Scores and Exceptions go to page 1 | Fix: back to page 1 on a sort change |
| L8 | Row padding | CharacterDetail scores, ActionLogTab, ScheduledTasksTab, scanner ResultsTable | py-3.5 or py-3 px-4 beside py-4 px-6 | Fix: px-6 py-4 (px-4 on a phone, F16); scores left aligned as on Scores |
| L9 | Row hover | every table | background/40 on every row, clickable or not | Style |
| L10 | A ticked row | every table with tick boxes | Looks the same as an unticked one | Build: ticked rows bg-accent/[5%]; the editing row keeps background/40 |
| L11 | Open a row by keyboard | UsersTab, CharactersTab, UserDetail | Rows open on click only | Build: clickable rows take tab focus and the focus ring and open on Enter |
| L12 | Sort hint on touch | SortableHead.tsx | Chevron hidden until sorted; no hover on touch | Build: on devices without hover, sortable heads show the chevron at 40% before they are sorted |
| L13 | Hand-written table heads | ActionLogTab, ScheduledTasksTab, scanner ResultsTable | th onClick, other padding, accent chevron, typed capitals, full grey | Fix: SortableHead (tertiary-heading, tracking-wide, py-3, default chevron, aria-sort); labels in sentence case uppercased by CSS |
| L14 | A table on a phone | ListPanel, every tab | Desktop table scrolling sideways | Owner, round 6 |
| L15 | The batch bar | BatchPopup.tsx | Floating pill at the bottom centre | Owner, round 6 |
| L16 | Select all | toggleAll in each tab | Ticks this page; ticks survive page changes | Owner, round 6 |
| L17 | Batch button on characters | BatchPopup, CharactersTab, UserDetail | Says Delete Selected; it unlinks; row icon is a trash can | Fix: 'Unlink Selected' and FaUnlink on character rows and the batch bar; colours stay decision 42 |
| L18 | Row actions | RowActions.tsx | Edit grey 50%, delete red 90% (decision 42) | Decided |
| L19 | Exceptions' own buttons | ExceptionsTab.tsx | Edit, Delete, Save, Cancel written by hand; no aria-labels | Fix: RowActions and ScoreEditCells' save and cancel (aria-labels, 30px touch gap); the first field takes focus on edit |
| L20 | Inline edit ticks on Character detail | CharacterDetail Member Since, Graph Color | Tick 13, gap-3, title only | Fix: tick 14, cross 16, gap-4, aria-labels, as row edits |
| L21 | Inline save busy | ScoreEditCells, ExceptionsTab | Tick stays clickable while saving | Fix: Button loading on inline ticks, drawer Create and Save, and the scanner's Link and Undo |
| L22 | A second score on the same week | ScoreEditCells vs DrawerPanel | Inline warns and saves; the drawer refuses | Fix: Save refused, line 'A score for this character on this date already exists.' (the drawer's) |
| L23 | Editing a row on a phone | ExceptionsTab, ScoreEditCells | Row needs about 350px and slides sideways | Build: below md, Edit opens the record in the right drawer's edit mode |
| L24 | Delete one score or exception | usePendingDeletes | Undo toast (decision 25), look on Small states | Decided |
| L25 | Delete or unlink a user or character | useAdminMutations, UnlinkModal | Type-to-confirm; words on the Words round | Decided |
| L26 | Users table | UsersTab.tsx | Name, Discord ID, characters linked | Style |
| L27 | Active and Archived characters | ViewSwitch, CharactersTab archived | On Archived characters | Decided |
| L28 | Names in tables | CharactersTab, Scores, Exceptions, Archived, UserDetail | Character names pink everywhere, even where nothing opens; user names white | Owner, round 7 |
| L29 | Participation order | CharacterDetail info row | '12/15 (80%)' beside tables' '80% (12/15)' | Fix: '80%' then '(12/15)' in small grey |
| L30 | Owner column label | CharactersTab | Says Discord ID; it is the owner's | Fix: 'Owner' as in Archived |
| L31 | Missing values | UsersTab, UserDetail, CharacterDetail, Archived | Dash, 'Unknown' and 'Unknown User' mixed | Fix: a dash for a missing value; 'Unknown' only where a name is expected |
| L32 | Week dates in tables | ScoresTab, scanner, Action Log | ISO in Scores and the scanner, 'Nov 26' elsewhere | Owner, round 10 |
| L33 | Filters on a phone | FilterTrigger, FilterSidebar (Scores, Action Log, Character detail) | Filter icon opens a 280px right panel | Owner, round 5 |
| L34 | Pagination | Pagination.tsx | Page N of M, Prev and Next | Style |

## Detail pages

| # | Moment | Where | What exists or is decided | Needs |
| --- | --- | --- | --- | --- |
| P1 | Back link | UserDetail, CharacterDetail | Identical on both | Style |
| P2 | Opening a detail page | UserDetail, CharacterDetail | Blank until data; nothing if the id is wrong | Build: the loading look of round 4 while it loads; EmptyState 'No user found' or 'No character found' with the Back link |
| P3 | Header card | UserDetail, CharacterDetail | Two layouts: avatar and Delete; art, level and three buttons or a menu | Owner, round 7 |
| P4 | Saving on Character detail | CharacterDetail.tsx | A header Save and a tick per field; Back drops unsaved changes | Owner, round 7 |
| P5 | Info rows | UserDetail, CharacterDetail | Same rows drawn twice with other padding | Fix: px-4 md:px-6 py-4, labels as Field |
| P6 | Card titles and counts | UserDetail 'Linked Characters', CharacterDetail 'Score History' | h3 text-lg and plain counts | Fix: SectionHeader (title text-xl, Badge neutral count, 72px) |
| P7 | Detail tables | UserDetail, CharacterDetail | No sticky head | Fix: sticky table head as on the lists |
| P8 | Ranking lookup failed | CharacterDetail level line | Grey 'Could not fetch ranking data' | Fix: danger-text with the triangle 12: 'Couldn't load the ranking' |

## Scanner, Action Log and Scheduled Tasks

| # | Moment | Where | What exists or is decided | Needs |
| --- | --- | --- | --- | --- |
| T1 | Scanner title | ScannerTab.tsx | 2xl medium, no header bar | Fix: SectionHeader look: text-xl, 72px, the rule under it |
| T2 | Scanner on a phone | ScannerTab.tsx | 'Unsupported Viewport' notice only | Owner, round 8 |
| T3 | Upload step layout | UploadPanel, CoveragePanel | Upload card beside the coverage column | Style |
| T4 | Drop zone | UploadPanel.tsx | No drag-over state; a div, not reachable by keyboard | Build: drag-over shows the hover look (accent edge, accent/5 fill); a button with a label, takes the focus ring |
| T5 | Thumbnails and remove X | UploadPanel.tsx | Hand-drawn SVG X on hover only; image not focusable | Fix: FaTimes 12 in a small round button, always shown on touch and on focus; the thumbnail is a button |
| T6 | Scan button size | UploadPanel.tsx | md 36px; other main actions sm | Fix: size sm, like Add New, New Scan and Finalize |
| T7 | Scan in progress | UploadPanel.tsx | Count with no live region | Build: role progressbar on the bar; the 'Scanning image X of Y' line is aria-live polite |
| T8 | Every image failed | useScanner.ts | A 4s toast, then the idle step | Build: the list error block inside the upload card ('No scores could be read from these images.', Retry) as well as the toast |
| T9 | Duplicate images | useScanner.ts addImages | One toast per duplicate | Fix: one toast per drop: 'Skipped 3 duplicate images' |
| T10 | Coverage while loading or failed | CoveragePanel, DbWeekCoverage | False zeros | Build: the loading look of round 4, then the list error block with Retry |
| T11 | Counts shown twice | OverviewPanel SummaryBar and cards | Strip and four cards with the same numbers | Owner, round 8 |
| T12 | Results panel height | ResultsTable, OverviewPanel | calc(525px + ...) overflows a 720px screen | Fix: ListPanel's md:h-[760px] capped at the visible height |
| T13 | No matched rows | ScannerTab.tsx | Table not drawn, no message | Build: EmptyState 'No scores matched' in the Matched Scores panel |
| T14 | Scanned images strip | ResultsTable.tsx | Failed and not found differ by 10% ring; hand-made spinner; retry has no label | Fix: one look for failed and not found (danger-light ring /30, opacity 60); Spinner 14; retry aria-label 'Rescan image' |
| T15 | Issue cards | IssueCards.tsx | Raw tints; Not Found card in white; dash joins | Fix: token tints (fill /10, edge /30) per A5; Not Found body in danger-text like the other red cards; dash joins become commas |
| T16 | No issues | IssueCards.tsx | 'No issues, scanned successfully!' (with a dash) at tertiary/40, no icon | Fix: EmptyState with FaCheck: 'No issues' |
| T17 | Finalize | OverviewPanel.tsx | Green success button | Style: follows round 1's 'it worked' colour |
| T18 | Errors inside scanner dialogs | ScannerModals Add Exception, Correct Score | Toast only | Fix: the error line under the field (xs danger-text) as Rename, plus the toast |
| T19 | Lightbox | Lightbox.tsx | Pink round arrows, counter, no close, no file name | Owner, round 8 |
| T20 | DB week coverage | CoveragePanel DbWeekCoverage | Tinted header bar, tight rows | Style |
| T21 | Clear Log confirm button | ActionLogTab handleClear | Says Delete | Fix: confirm button 'Clear' |
| T22 | Action Log filter bar | ActionLogTab.tsx | gap-2 where others are gap-3 | Fix: gap-3 |
| T23 | Action Log rows | ActionLogTab.tsx | Eye icon /40 hover white | Fix: tertiary-icon at rest, accent on hover (decision 42's edit icon) |
| T24 | Category badges | ActionLogTab CATEGORY_BADGE_VARIANT | Green, pink, red | Style |
| T25 | Time zone | ActionLogTab formatTimestamp | America/New_York, header says EST all year | Fix: America/Toronto and the zone helper: header 'Date & Time', bar note 'Times are Toronto time' as on Scheduled Tasks |
| T26 | Action Log first load | ActionLogTab.tsx | Shows 'No actions recorded yet.' while loading | Fix: pass loading to ListPanel |
| T27 | Empty icon sizes | ActionLogTab, ScheduledTasksTab | 24 and 26 | Fix: 24 |
| T28 | Details dialog | ActionLogTab.tsx | Own copy of the dialog: round red-hover X, sinks from below | Fix: on DialogPanel with WarningModal's motion and the boxed X 16; section boxes stay |
| T29 | Changes Made on a phone | ActionLogTab.tsx | Three columns squeezed at 375 | Build: below sm each change stacks: field, old (danger-text) above new (success) |
| T30 | Scheduled Tasks rows | ScheduledTasksTab.tsx | text-xs /70 data, three greys, row height jumps on full pages | Fix: data text-sm tertiary, secondary lines tertiary-heading, hints tertiary/50; rows at natural height always |
| T31 | Reset note on two tasks | ScheduledTasksTab.tsx | On Small states | Decided |

## Member dashboard

| # | Moment | Where | What exists or is decided | Needs |
| --- | --- | --- | --- | --- |
| M1 | Top of page, several characters, past scores, no character | Dashboard.tsx, PreviousScore.tsx | On Member dashboard | Decided |
| M2 | Graph colour | Graph.tsx | Always raw #FFBDD5; Discord draws the member's own colour | Fix: line and fill in the character's graph colour (Saku Pink 255,189,213 by default) as /graph does; grid and axis from tertiary; tooltip 'Score: 12,345' with the popover shadow |
| M3 | Graph for screen readers | Graph.tsx | No text alternative | Build: aria-label 'Culvert scores, last 8 weeks'; the list beside it carries the numbers |
| M4 | Graph and list empty | Dashboard.tsx | 'No scores yet' in both | Style |

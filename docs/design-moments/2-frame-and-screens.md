# Design moments 2: page frame and screens

Last updated: 2026-12-01

Part of [design-moments.md](../design-moments.md), the working list for the whole-panel design pass. Classes are explained there.

## Page frame and brand

| # | Moment | Where | What exists or is decided | Needs |
| --- | --- | --- | --- | --- |
| F1 | Logo and wordmark in the header | Header.tsx, assets/logo.webp | Logo 36/48 and 'Saku' in Karla 2xl/4xl, an h1, not a link | Owner, round 2 |
| F2 | Logo leads home | Header.tsx | Not a link | Done (decision 43) |
| F3 | Login page | pages/Login.tsx | Card with logo, rule, one line, Discord button | Owner, round 2 |
| F4 | Login error in pink | Login.tsx | Accent box while every other error is red | Done (decision 43) |
| F5 | Login after tapping the button | Login.tsx | No busy state | Done (decision 43) |
| F6 | Link preview when the site is shared | index.html | No og tags; Discord shows the bare link | Owner, round 2 |
| F7 | Tab title, home-screen icon | index.html, public/favicon.png | 'Saku' on every page; one 720 byte favicon; no apple-touch-icon or manifest | Done (decision 43) |
| F8 | Header side padding moves by route | Header.tsx, Dashboard | Admin 32px, dashboard 48px, animated by transition-all | Done (decision 43) |
| F9 | Header on a phone | Header.tsx, AdminPanel.tsx topbar | 80px header plus 56px topbar | Owner, round 5 |
| F10 | Account menu role | Header.tsx | Role icon on phone only | Done (decision 43) |
| F10b | Menu keys | Header.tsx menu, CharacterDetail three dots | No arrow keys; the character menu ignores Escape | Done (decision 43) |
| F11 | Admin sidebar | AdminSidebar.tsx | 220px, groups, active pink on a fill | Style |
| F12 | Refresh button gives no feedback | AdminSidebar.tsx | No busy state | Done (decision 43) |
| F13 | Footer | Footer.tsx | '(c) 2024 Saku', 16px, TODO comments | Done (decision 43) |
| F14 | Bees only page | BeesOnly.tsx | On Small states | Decided |
| F15 | The guild's name | whole panel | 'a member of Saku' (decision 25) | Decided |
| F16 | Phone gutters | ListPanel px-6, UserDetail px-6, CharacterDetail px-4 md:px-6 | Three gutters | Done (decision 43) |

## Lists

| # | Moment | Where | What exists or is decided | Needs |
| --- | --- | --- | --- | --- |
| L1 | List panel | ListPanel.tsx | Header, rule, filter bar, table, pagination; 760px tall on desktop | Style |
| L2 | Count while loading | SectionHeader (loading never passed) | Pill shows 0 then jumps | Done (decision 43) |
| L3 | Add New on Characters | CharactersTab.tsx | Hand copy of SectionHeader's button | Done (decision 43) |
| L4 | Search width | UsersTab, ExceptionsTab | max-w-xs on two lists, flex-1 on two | Done (decision 43) |
| L5 | Clear the search | SearchInput.tsx | No clear X | Done (decision 43) |
| L6 | Empty list wording | UsersTab, ScoresTab | Users never says 'matching'; Scores ignores the date filter | Done (decision 43) |
| L7 | Page after a sort | UsersTab, CharactersTab | Stay on the page; Scores and Exceptions go to page 1 | Done (decision 43) |
| L8 | Row padding | CharacterDetail scores, ActionLogTab, ScheduledTasksTab, scanner ResultsTable | py-3.5 or py-3 px-4 beside py-4 px-6 | Done (decision 43) |
| L9 | Row hover | every table | background/40 on every row, clickable or not | Style |
| L10 | A ticked row | every table with tick boxes | Looks the same as an unticked one | Done (decision 43) |
| L11 | Open a row by keyboard | UsersTab, CharactersTab, UserDetail | Rows open on click only | Done (decision 43) |
| L12 | Sort hint on touch | SortableHead.tsx | Chevron hidden until sorted; no hover on touch | Done (decision 43) |
| L13 | Hand-written table heads | ActionLogTab, ScheduledTasksTab, scanner ResultsTable | th onClick, other padding, accent chevron, typed capitals, full grey | Done (decision 43) |
| L14 | A table on a phone | ListPanel, every tab | Desktop table scrolling sideways | Owner, round 6 |
| L15 | The batch bar | BatchPopup.tsx | Floating pill at the bottom centre | Owner, round 6 |
| L16 | Select all | toggleAll in each tab | Ticks this page; ticks survive page changes | Owner, round 6 |
| L17 | Batch button on characters | BatchPopup, CharactersTab, UserDetail | Says Delete Selected; it unlinks; row icon is a trash can | Done (decision 43) |
| L18 | Row actions | RowActions.tsx | Edit grey 50%, delete red 90% (decision 42) | Decided |
| L19 | Exceptions' own buttons | ExceptionsTab.tsx | Edit, Delete, Save, Cancel written by hand; no aria-labels | Done (decision 43) |
| L20 | Inline edit ticks on Character detail | CharacterDetail Member Since, Graph Color | Tick 13, gap-3, title only | Done (decision 43) |
| L21 | Inline save busy | ScoreEditCells, ExceptionsTab | Tick stays clickable while saving | Done (decision 43) |
| L22 | A second score on the same week | ScoreEditCells vs DrawerPanel | Inline warns and saves; the drawer refuses | Done (decision 43) |
| L23 | Editing a row on a phone | ExceptionsTab, ScoreEditCells | Row needs about 350px and slides sideways | Build: below md, Edit opens the record in the right drawer's edit mode. Open, not built: the drawer saves a score by its date, so editing the date on a phone needs new save logic (round 6) |
| L24 | Delete one score or exception | usePendingDeletes | Undo toast (decision 25), look on Small states | Decided |
| L25 | Delete or unlink a user or character | useAdminMutations, UnlinkModal | Type-to-confirm; words on the Words round | Decided |
| L26 | Users table | UsersTab.tsx | Name, Discord ID, characters linked | Style |
| L27 | Active and Archived characters | ViewSwitch, CharactersTab archived | On Archived characters | Decided |
| L28 | Names in tables | CharactersTab, Scores, Exceptions, Archived, UserDetail | Character names pink everywhere, even where nothing opens; user names white | Owner, round 7 |
| L29 | Participation order | CharacterDetail info row | '12/15 (80%)' beside tables' '80% (12/15)' | Done (decision 43) |
| L30 | Owner column label | CharactersTab | Says Discord ID; it is the owner's | Done (decision 43) |
| L31 | Missing values | UsersTab, UserDetail, CharacterDetail, Archived | Dash, 'Unknown' and 'Unknown User' mixed | Done (decision 43) |
| L32 | Week dates in tables | ScoresTab, scanner, Action Log | ISO in Scores and the scanner, 'Nov 26' elsewhere | Owner, round 10 |
| L33 | Filters on a phone | FilterTrigger, FilterSidebar (Scores, Action Log, Character detail) | Filter icon opens a 280px right panel | Owner, round 5 |
| L34 | Pagination | Pagination.tsx | Page N of M, Prev and Next | Style |

## Detail pages

| # | Moment | Where | What exists or is decided | Needs |
| --- | --- | --- | --- | --- |
| P1 | Back link | UserDetail, CharacterDetail | Identical on both | Style |
| P2 | Opening a detail page | UserDetail, CharacterDetail | Blank until data; nothing if the id is wrong | Done (decision 43) |
| P3 | Header card | UserDetail, CharacterDetail | Two layouts: avatar and Delete; art, level and three buttons or a menu | Owner, round 7 |
| P4 | Saving on Character detail | CharacterDetail.tsx | A header Save and a tick per field; Back drops unsaved changes | Owner, round 7 |
| P5 | Info rows | UserDetail, CharacterDetail | Same rows drawn twice with other padding | Done (decision 43), except: character detail rows keep their padding (they hold a date picker and a select) |
| P6 | Card titles and counts | UserDetail 'Linked Characters', CharacterDetail 'Score History' | h3 text-lg and plain counts | Done (decision 43) |
| P7 | Detail tables | UserDetail, CharacterDetail | No sticky head | Done (decision 43) |
| P8 | Ranking lookup failed | CharacterDetail level line | Grey 'Could not fetch ranking data' | Done (decision 43) |

## Scanner, Action Log and Scheduled Tasks

| # | Moment | Where | What exists or is decided | Needs |
| --- | --- | --- | --- | --- |
| T1 | Scanner title | ScannerTab.tsx | 2xl medium, no header bar | Done (decision 43), except: title weight waits on row A10 |
| T2 | Scanner on a phone | ScannerTab.tsx | 'Unsupported Viewport' notice only | Owner, round 8 |
| T3 | Upload step layout | UploadPanel, CoveragePanel | Upload card beside the coverage column | Style |
| T4 | Drop zone | UploadPanel.tsx | No drag-over state; a div, not reachable by keyboard | Done (decision 43) |
| T5 | Thumbnails and remove X | UploadPanel.tsx | Hand-drawn SVG X on hover only; image not focusable | Done (decision 43) |
| T6 | Scan button size | UploadPanel.tsx | md 36px; other main actions sm | Done (decision 43) |
| T7 | Scan in progress | UploadPanel.tsx | Count with no live region | Done (decision 43) |
| T8 | Every image failed | useScanner.ts | A 4s toast, then the idle step | Done (decision 43) |
| T9 | Duplicate images | useScanner.ts addImages | One toast per duplicate | Done (decision 43) |
| T10 | Coverage while loading or failed | CoveragePanel, DbWeekCoverage | False zeros | Done (decision 43) |
| T11 | Counts shown twice | OverviewPanel SummaryBar and cards | Strip and four cards with the same numbers | Owner, round 8 |
| T12 | Results panel height | ResultsTable, OverviewPanel | calc(525px + ...) overflows a 720px screen | Done (decision 43) |
| T13 | No matched rows | ScannerTab.tsx | Table not drawn, no message | Done (decision 43) |
| T14 | Scanned images strip | ResultsTable.tsx | Failed and not found differ by 10% ring; hand-made spinner; retry has no label | Done (decision 43) |
| T15 | Issue cards | IssueCards.tsx | Raw tints; Not Found card in white; dash joins | Done (decision 43) |
| T16 | No issues | IssueCards.tsx | 'No issues, scanned successfully!' (with a dash) at tertiary/40, no icon | Done (decision 43) |
| T17 | Finalize | OverviewPanel.tsx | Green success button | Style: follows round 1's 'it worked' colour |
| T18 | Errors inside scanner dialogs | ScannerModals Add Exception, Correct Score | Toast only | Done (decision 43) |
| T19 | Lightbox | Lightbox.tsx | Pink round arrows, counter, no close, no file name | Owner, round 8 |
| T20 | DB week coverage | CoveragePanel DbWeekCoverage | Tinted header bar, tight rows | Style |
| T21 | Clear Log confirm button | ActionLogTab handleClear | Says Delete | Done (decision 43) |
| T22 | Action Log filter bar | ActionLogTab.tsx | gap-2 where others are gap-3 | Done (decision 43) |
| T23 | Action Log rows | ActionLogTab.tsx | Eye icon /40 hover white | Done (decision 43) |
| T24 | Category badges | ActionLogTab CATEGORY_BADGE_VARIANT | Green, pink, red | Style |
| T25 | Time zone | ActionLogTab formatTimestamp | America/New_York, header says EST all year | Fix: America/Toronto and the zone helper: header 'Date & Time', bar note 'Times are Toronto time' as on Scheduled Tasks |
| T26 | Action Log first load | ActionLogTab.tsx | Shows 'No actions recorded yet.' while loading | Done (decision 43) |
| T27 | Empty icon sizes | ActionLogTab, ScheduledTasksTab | 24 and 26 | Done (decision 43) |
| T28 | Details dialog | ActionLogTab.tsx | Own copy of the dialog: round red-hover X, sinks from below | Done (decision 43) |
| T29 | Changes Made on a phone | ActionLogTab.tsx | Three columns squeezed at 375 | Done (decision 43) |
| T30 | Scheduled Tasks rows | ScheduledTasksTab.tsx | text-xs /70 data, three greys, row height jumps on full pages | Done (decision 43) |
| T31 | Reset note on two tasks | ScheduledTasksTab.tsx | On Small states | Decided |

## Member dashboard

| # | Moment | Where | What exists or is decided | Needs |
| --- | --- | --- | --- | --- |
| M1 | Top of page, several characters, past scores, no character | Dashboard.tsx, PreviousScore.tsx | On Member dashboard | Decided |
| M2 | Graph colour | Graph.tsx | Always raw #FFBDD5; Discord draws the member's own colour | Fix: line and fill in the character's graph colour (Saku Pink 255,189,213 by default) as /graph does; grid and axis from tertiary; tooltip 'Score: 12,345' with the popover shadow |
| M3 | Graph for screen readers | Graph.tsx | No text alternative | Done (decision 43) |
| M4 | Graph and list empty | Dashboard.tsx | 'No scores yet' in both | Style |

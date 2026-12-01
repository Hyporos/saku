# Design moments 3: motion

Last updated: 2026-12-01

Part of [design-moments.md](../design-moments.md), the working list for the whole-panel design pass. Classes are explained there.

## Motion

| # | Moment | Where | What exists or is decided | Needs |
| --- | --- | --- | --- | --- |
| N1 | How the whole panel moves | every overlay, list and page | Ten durations 100 to 500ms, four easings, scale-fade popups and dialogs, slide panels, sideways toasts, hard cuts between sections | Owner, round 4 |
| N2 | Dialog opens and closes | WarningModal | 200ms fade, scale 95, rise 8px | Owner, round 4 |
| N3 | Side panel slides | Drawer, FilterSidebar, Header profile, AdminSidebar | 300ms slide | Owner, round 4 |
| N4 | Popover opens | Select, DatePicker, Autocomplete, menus | 180ms fade, scale 95, 4px drop | Owner, round 4 |
| N5 | Toast arrives and leaves | Notifications.tsx | 300ms ease-out, 16px from the right | Owner, round 4 |
| N6 | Batch bar arrives | BatchPopup.tsx | 200ms rise and scale | Owner, round 4 |
| N7 | Section, filter and page changes | AdminPanel, tabs | Hard cut | Owner, round 4 |
| N8 | Button press | Button.tsx | Colour only; inline icons grow 5% over 100ms | Owner, round 4 |
| N9 | A deleted row leaves | usePendingDeletes, tabs | Vanishes at once; look on Small states | Owner, round 4 |
| N10 | The dashboard graph appears | Graph.tsx | At once, no draw | Owner, round 4 |
| N11 | Lightbox opens | Lightbox.tsx | 200ms fade and scale, no rise | Owner, round 4 |
| N12 | Placeholder pulse | Dashboard Bar | 2s pulse | Owner, round 4 |
| N13 | Durations and easings in one place | whole panel | Hand-typed in each file | Fix: four named durations (fast 150, popover 180, dialog 200, panel 300) and the default easing; round 4's pick sets their values |
| N14 | Mount and unmount timers | about 12 copies of the two-frame mount; exits at 200, 220 and 260 | Three exit clocks | Fix: one shared mount hook: two frames in, unmount at the duration plus 20ms; useModals' 260 becomes 220 |
| N15 | Menus that wait for transitionend | Header menu, CharacterDetail menu | 200ms; can stay mounted unseen | Fix: popover duration (180) and the shared hook's timer |
| N16 | Details dialog sinks from below | ActionLogTab.tsx | translate-y +4px | Fix: -translate-y-2 like WarningModal |
| N17 | Autocomplete grows from its centre | AutocompleteInput.tsx | No origin | Fix: origin-top-left |
| N18 | Link character user picker | LinkCharacterModal.tsx | Grows by max-height over 150ms ease-in-out, rounded-lg, edge /20 | Fix: Select's popover: fade and scale, popover duration, rounded-xl, edge /[8%], popover shadow; no max-height animation |
| N19 | Admin menu scrim | AdminPanel.tsx | 200ms while its panel is 300ms | Fix: panel duration (300) |
| N20 | Toasts restack | Notifications.tsx | 240ms ease | Fix: the toast's own 300ms ease-out |
| N21 | Toast countdown bar | Notifications.tsx | Animates width; paused style is dead code | Fix: transform scaleX from the left instead of width; pause works through A49 |
| N22 | Colour changes that use transition-all | Checkbox, details close X, CopyId, Header row | 200ms or transition-all | Fix: transition-colors at the fast duration (150); the tick keeps its 150ms scale; CopyId swaps with one timer |
| N23 | Scan pulse and segment colours | UploadPanel.tsx | animate-pulse without motion-safe; 300ms colour | Fix: colour at 150; pulses follow the global reduce rule like the rest (motion-safe prefix dropped on the dashboard too) |
| N24 | Coverage bar | CoveragePanel.tsx | 500ms width | Fix: transform scaleX at the panel duration (300) |
| N25 | Spinners | Spinner, Button, SectionHeader, ResultsTable | FaSpinner at 20, 14, 13; a hand-made ring | Fix: FaSpinner everywhere: 20 in panels, 14 in buttons and beside titles |
| N26 | Unused lightbox keyframes | tailwind.config.js lbIn, lbOut | Defined, never used | Fix: lbIn, lbOut and animate-lb-* removed |
| N27 | Hover, chevrons, row and nav colours | every list and menu | 150ms colour | Style |
| N28 | Desktop sidebar never animates | AdminSidebar.tsx | Static from md | Style |
| N29 | Reduce motion | global.css | Every CSS duration 0.01ms | Style |
| N30 | No motion doc | docs/ | Nothing lists the animations | Build: after round 4: every animation, its duration and its reduced-motion row |
| N31 | Leaving for Discord login and logout | Login.tsx, LOGOUT_URL | Full page loads drawn by the browser | Platform |
| N32 | Native scrollbar fade, pickers | global.css | Drawn by the system | Platform |

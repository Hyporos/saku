# Design moments 1: app-wide

Last updated: 2026-12-01

Part of [design-moments.md](../design-moments.md), the working list for the whole-panel design pass. Classes are explained there.

## App-wide

| # | Moment | Where | What exists or is decided | Needs |
| --- | --- | --- | --- | --- |
| A1 | Page background and the two surfaces | tailwind.config.js, global.css | Page #292A30 flat, panels #222328 with no edge or shadow | Owner, round 1 |
| A2 | Scrim behind panels and dialogs | Drawer, FilterSidebar, Header, AdminPanel, WarningModal, ScannerModals, Lightbox | Five looks: black/60, black/40 with 2px blur, black/50 with 4px blur, background/60 with blur, black/80 on the lightbox | Owner, round 1 |
| A3 | What 'it worked' looks like | Notifications.tsx, Badge.tsx, Checkbox, CopyId, RenameModal | Success toast, tick and copied mark are pink; badges, found lines, Finalize and Restore are green #669A68 | Owner, round 1 |
| A4 | Status colours and contrast tokens | tailwind.config.js, docs/webapp.md | Headers 65%, icons, red #CA7272, field edges 35% (decision 42) | Decided |
| A5 | Colours that skip the tokens | scanner/IssueCards.tsx, ScannerModals.tsx, LinkCharacterModal.tsx, Header.tsx, PreviousScore.tsx | Tailwind red, orange, yellow, blue, red-400, green-400; raw #7FA3C8, #00FF0A, #FF0000 | Fix: red-900/800 to danger (fill /10, edge /30); orange to warn; yellow to warn-yellow; blue and #7FA3C8 to a new `info` token at #7FA3C8; text-red-400 to danger-text; text-green-400 to text-success |
| A6 | Tooltip surface | components/Tooltip.tsx | Raw #16171b, shadow-xl, z-9999, hover only, used once | Fix: bg-panel, border tertiary/[8%], the popover shadow; also shows on keyboard focus (group-focus-within); native titles stay elsewhere |
| A7 | Accent pink one unit off from Discord | tailwind.config.js accent; bot ACCENT | Webapp #FFC3C6, every Discord colour and card #FFC3C5 | Fix: accent #FFC3C5, the value every Discord message and card uses |
| A8 | Font | index.html, tailwind.config.js; bot canvas/canvasUtils.js | Karla in the panel; Quicksand on the level card and leaderboard | Owner, round 3 |
| A9 | Font weights loaded | index.html | Karla 200 to 800 plus italics; only 300 to 600 used | Fix: load weights 300 to 600 of the picked font, no italics |
| A10 | Weight of page, panel and dialog titles | SectionHeader, Drawer, WarningModal, detail pages | Regular weight at text-xl (panels) and text-lg (dialogs) | Owner, round 3 |
| A11 | Title sizes off the ladder | ScannerTab.tsx h2, ScannerModals.tsx h3, FilterSidebar.tsx h3, detail card h3 | Scanner title 2xl medium, scanner dialogs base medium, filter panel sm medium | Fix: panel and page titles text-xl, dialog and drawer-section titles text-lg, colour white; weight from round 3 |
| A12 | Odd text sizes | DatePicker weekdays, scanner labels, ViewSwitch count, Footer | text-[10px] x10, text-[11px], text-[16px] | Fix: 10px and 11px to text-xs; Footer 16px to text-sm |
| A13 | Small uppercase labels | Field.tsx, LinkCharacterModal, ScannerModals, FilterSidebar, scanner panels, AdminSidebar | Four trackings and four greys for one label | Fix: form and card labels: text-xs uppercase tracking-wide font-medium text-tertiary (Field); group names and table heads: tertiary-heading, tracking-wide |
| A14 | Muted text strengths | whole panel | Nine greys: tertiary /30 /35 /40 /45 /50 /55 /60 /70 /80 | Fix: three steps: text-tertiary (muted body), tertiary-heading 65% (was /55 /60 /70 /80: secondary lines, card titles), tertiary/50 (was /30 /35 /40 /45: hints, empty lines, Page N of M) |
| A15 | Corner radius | whole panel | lg controls, xl panels and popovers, 2xl dialogs; stragglers rounded (4px) and rounded-md | Fix: rounded-lg controls and small cards, rounded-xl panels, popovers, toasts, rounded-2xl dialogs (WarningModal, the details dialog, the scanner dialogs once on WarningModal), rounded-full pills; held as tokens so round 1 changes them in one place |
| A16 | Shadows | whole panel | Ten recipes, box and drop shadows mixed | Fix: popovers: box-shadow 0 8px 32px rgba(0,0,0,.5); dialogs, toasts, the batch bar and the login card: 0 6px 24px rgba(0,0,0,.45); panels none; as two tokens |
| A17 | Edges and dividers | whole panel; Divider.tsx unused | Edges at 6, 8, 10 and 20%; 14 hand-drawn rules | Fix: outer edges of every floating surface border-tertiary/[8%]; lines inside a panel /[6%]; the rule under a panel header bg-tertiary/20 through Divider (rewired to /20 and used for all 14 rules); scanner panels lose their border like ListPanel |
| A18 | Scrollbars | global.css, ListPanel SCROLL_CLASSES, scanner panels | 8px page bar in raw #B5B7C8, 6px table bar, 4px and 6px scanner bars | Fix: one 8px bar everywhere, thumb tertiary/20, track transparent, from the tokens |
| A19 | Stacking order | 14 z-index values | A scanner dialog sits under the phone sidebar | Fix: named layers: sticky 10, side panels 40 (scrim) and 50, dialogs 60 and 70 (WarningModal, details, scanner dialogs, Lightbox), popovers 80, batch bar 85, toasts 90, tooltip 100 |
| A20 | Text selection, color-scheme, tap highlight | global.css | Browser blue selection, light native pickers | Build: ::selection accent/30 with white text; color-scheme: dark; -webkit-tap-highlight-color: transparent |
| A21 | Bar heights | SectionHeader 70, filter bar 63, detail headers 72, pagination 49 | One-off heights | Fix: section and card headers h-18 (72px), filter bars h-16 (64px) |
| A22 | Icon set | react-icons/fa in 45 files | Font Awesome 5 solid | Owner, round 3 |
| A23 | Icon sizes and nudges | whole panel | 15 sizes; margins of 1 or 2px set by hand | Fix: 16 nav and dialog headers, 14 row actions, 12 inside buttons (11, 13, 15 become 12), 10 chevrons (9 becomes 10), 24 empty states; the nudge lives once in Button's icon slot |
| A24 | Button variants at rest, hover, press | Button.tsx | One tint recipe; danger at 15/30/40 | Style |
| A25 | Footer buttons ignore the sizes | WarningModal, DrawerPanel, LinkCharacterModal, ScannerModals | h-auto py-2.5 (about 40px) by hand | Fix: size lg (42px), h-auto and py overrides removed |
| A26 | Disabled dimmed twice | Pagination.tsx, ScoreEditCells, ExceptionsTab tick | Variant swap or /35 colour on top of opacity-40 | Fix: opacity-40 only; keep the variant and colour |
| A27 | Pressed or toggled button | Button.tsx pressed prop | aria-pressed set, no visible state | Build: pressed shows the ViewSwitch selected look: bg-accent/10, text-accent |
| A28 | Buttons built by hand | Login Discord link, Header switch and log out, View Results, issue card actions, Last Scan | Hand-set paddings, 18px issue buttons, raw red-400 hover | Fix: Button everywhere: a new discord variant for login (#5865F2, hover #4752C4, size lg full); Header switch = secondary full, log out = danger full (as BeesOnly); View Results = secondary sm full; issue card actions = sm in their tone variant |
| A29 | Close buttons | Drawer, FilterSidebar, Notifications, ActionLogTab details, Header profile | Boxed X 16, bare X 14, faint X 10, round red-hover X 11, none | Fix: panels and dialogs: Drawer's boxed X 16 (tertiary, mobile size); toast dismiss X 12 at tertiary/50 |
| A30 | Account panel on a phone has no close | Header.tsx profile panel | Closes by scrim or Escape only | Build: the boxed X 16 in a header row, as the Drawer |
| A31 | Keyboard focus ring | Button, Checkbox, ViewSwitch, SortableHead and the controls without one | 1px ring in the control's colour; none on inline buttons, nav, header, search, CopyId, Discord link | Fix: focus-visible:ring-1 in the control's colour at 50% on every control; Checkbox focus becomes focus-visible; the search bar shows the ring around the bar |
| A32 | Text field padding | ScannerModals inputs, scanner read-only field | px-3 py-2; read-only has its own dim look | Fix: inputCls (px-4 py-2.5); read-only uses FIELD_EDGE's disabled state |
| A33 | Field states: focused, invalid, disabled | FIELD_EDGE, inputCls | Decision 42; their look is on Small states | Decided |
| A34 | Error and found lines under fields | RenameModal, TransferModal, LinkCharacterModal, ScoreEditCells | -mt hacks; text-green-400 beside text-success | Fix: error xs danger-text and found line xs text-success, placed by Field's gap-1.5, no negative margins |
| A35 | Select edge | Select.tsx | Grey 20%, kept by decision 42 | Decided |
| A36 | Select disabled and invalid | Select.tsx | Neither exists | Build: disabled: opacity-40 like a disabled secondary button; invalid prop: danger-text edge, as the date button |
| A37 | Select colour dot and avatar sizes | Select.tsx | Avatar 4 in the trigger, 5 in the list | Fix: w-4 h-4 in trigger and list |
| A38 | Date picker hover edge | DatePicker.tsx | Grey 60% on hover and open (decision 42) | Decided |
| A39 | Date picker weekday heads and clear X | DatePicker.tsx | 10px at tertiary/40; clear X red at rest | Fix: weekday heads text-xs tertiary/50; clear X tertiary/50 at rest, white on hover |
| A40 | Checkbox edge, hover and disabled | Checkbox.tsx | Edge 25%, hover white/[3%], no disabled | Fix: edge tertiary-edge (35%) like fields; hover bg-tertiary/[8%]; disabled opacity-40 |
| A41 | Pills and counts | Badge, SectionHeader count, ViewSwitch count, scanner chips | Five pill styles | Fix: Badge gains neutral (bg-background, text-tertiary, border tertiary/20), warn and info variants; the count pills and scanner chips become Badge (xs, px-2 py-0.5, rounded-full); the lightbox counter stays |
| A42 | Confirm dialog shell | WarningModal.tsx | Icon circle, title, type-to-confirm, focus trap, Escape, focus return | Style |
| A43 | A dialog on a phone | WarningModal, ScannerModals, Drawer | Centred card with 16px margin; scanner dialogs fixed width | Owner, round 5 |
| A44 | Scanner dialogs off the shared shell | scanner/ScannerModals.tsx | Four hand-built dialogs: no icon, no motion, buttons small and reversed | Fix: rebuilt on WarningModal and DialogPanel: icon circle, title text-lg, rounded-2xl, primary action first then Cancel, full width, size lg; the drag-out guard moves into DialogPanel for every dialog |
| A45 | Footer button order | ScannerModals, BatchPopup | Scanner dialogs put Cancel first | Fix: primary action first, Cancel second, both flex-1 (as WarningModal, Drawer, LinkCharacter) |
| A46 | Right-hand panels | Drawer, FilterSidebar, Header profile panel | Three headers, three scrims, two edges | Fix: Drawer's header row (px-5 md:px-8 py-5, title text-xl, boxed X 16) and border-l /[8%]; widths stay |
| A47 | Creating a record | Drawer.tsx, DrawerPanel.tsx | Right drawer, full screen on a phone | Style |
| A48 | Toast | Notifications.tsx | Card 320, icon ring, progress bar, live regions | Style |
| A49 | Toast on a small phone and over the batch bar | Notifications.tsx, BatchPopup.tsx | Clipped at 320; covers the batch bar at 375; timer never pauses | Build: max-width calc(100vw - 2rem); stacks above the batch bar when it shows; countdown pauses while hovered or focused |
| A50 | Undo after a delete | usePendingDeletes, Notifications | On Small states | Decided |
| A51 | Loading look | Spinner.tsx, ListPanel, Dashboard Bar, App.tsx fallbacks | Spinner on lists, pulsing bars on the dashboard, 'Loading...' text, blank fallbacks | Owner, round 4 |
| A52 | First paint and session check | index.html, App.tsx ProtectedRoute, Login.tsx | Blank dark page; login form flashes before the redirect | Build: a still logo frame on #292A30 in index.html; Login waits for the session check before drawing the form |
| A53 | Busy cue with reduced motion | Spinner.tsx, Notifications.tsx, timers | Spinner freezes into a still icon; countdown jumps to empty; closing overlays block clicks 200 to 300ms | Build: under reduce: the spinner shows the word Loading beside a still icon; the countdown bar is hidden; unmount timers drop to 0 |
| A54 | Empty state copies | EmptyState, Dashboard Notice, ListPanel error, detail pages, scanner | Three hand copies; no action slot | Fix: EmptyState (icon 24, text-sm tertiary/50, gap-3) with an optional action, used by the list error, detail empties, the scanner's no-issues line; Dashboard Notice waits for its round |
| A55 | Tooltips | Tooltip.tsx once, native title 29 times | Two systems | Style: native title plus aria-label; Tooltip only for file names (A6) |
| A56 | Session expired | AuthContext, lists, scanner | Lists say Couldn't load; scanner shows a generic toast; Login says nothing | Build: an expired session goes straight to Login, which shows once 'You were signed out. Sign in again.' in the hint style; no Couldn't load block or toast first |
| A57 | 404 and crash | App.tsx catch-all | Unknown address jumps home silently; no error boundary | Build: a card in the Login card style: logo, one line ('This page doesn't exist.' / 'Something broke on this page.'), Button primary full 'Go home' |
| A58 | Form that can't be sent yet | DrawerPanel, LinkCharacterModal | Create disabled with no reason | Build: one hint line above the footer buttons (xs tertiary/50) naming the missing field |

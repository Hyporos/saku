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
| A5 | Colours that skip the tokens | scanner/IssueCards.tsx, ScannerModals.tsx, LinkCharacterModal.tsx, Header.tsx, PreviousScore.tsx | Tailwind red, orange, yellow, blue, red-400, green-400; raw #7FA3C8, #00FF0A, #FF0000 | Done (decision 43) |
| A6 | Tooltip surface | components/Tooltip.tsx | Raw #16171b, shadow-xl, z-9999, hover only, used once | Done (decision 43) |
| A7 | Accent pink one unit off from Discord | tailwind.config.js accent; bot ACCENT | Webapp #FFC3C6, every Discord colour and card #FFC3C5 | Done (decision 43) |
| A8 | Font | index.html, tailwind.config.js; bot canvas/canvasUtils.js | Karla in the panel; Quicksand on the level card and leaderboard | Owner, round 3 |
| A9 | Font weights loaded | index.html | Karla 200 to 800 plus italics; only 300 to 600 used | Done (decision 43) |
| A10 | Weight of page, panel and dialog titles | SectionHeader, Drawer, WarningModal, detail pages | Regular weight at text-xl (panels) and text-lg (dialogs) | Owner, round 3 |
| A11 | Title sizes off the ladder | ScannerTab.tsx h2, ScannerModals.tsx h3, FilterSidebar.tsx h3, detail card h3 | Scanner title 2xl medium, scanner dialogs base medium, filter panel sm medium | Done (decision 43), except: the scanner titles keep their weight; row A10 owns it |
| A12 | Odd text sizes | DatePicker weekdays, scanner labels, ViewSwitch count, Footer | text-[10px] x10, text-[11px], text-[16px] | Done (decision 43) |
| A13 | Small uppercase labels | Field.tsx, LinkCharacterModal, ScannerModals, FilterSidebar, scanner panels, AdminSidebar | Four trackings and four greys for one label | Done (decision 43) |
| A14 | Muted text strengths | whole panel | Nine greys: tertiary /30 /35 /40 /45 /50 /55 /60 /70 /80 | Done (decision 43) |
| A15 | Corner radius | whole panel | lg controls, xl panels and popovers, 2xl dialogs; stragglers rounded (4px) and rounded-md | Done (decision 43), except: small radii on the checkbox, dashboard skeleton, view switch thumb, date picker chips and PreviousScore wait on round 1 and the Member dashboard round |
| A16 | Shadows | whole panel | Ten recipes, box and drop shadows mixed | Done (decision 43) |
| A17 | Edges and dividers | whole panel; Divider.tsx unused | Edges at 6, 8, 10 and 20%; 14 hand-drawn rules | Done (decision 43) |
| A18 | Scrollbars | global.css, ListPanel SCROLL_CLASSES, scanner panels | 8px page bar in raw #B5B7C8, 6px table bar, 4px and 6px scanner bars | Done (decision 43) |
| A19 | Stacking order | 14 z-index values | A scanner dialog sits under the phone sidebar | Done (decision 43) |
| A20 | Text selection, color-scheme, tap highlight | global.css | Browser blue selection, light native pickers | Done (decision 43) |
| A21 | Bar heights | SectionHeader 70, filter bar 63, detail headers 72, pagination 49 | One-off heights | Done (decision 43) |
| A22 | Icon set | react-icons/fa in 45 files | Font Awesome 5 solid | Owner, round 3 |
| A23 | Icon sizes and nudges | whole panel | 15 sizes; margins of 1 or 2px set by hand | Done (decision 43) |
| A24 | Button variants at rest, hover, press | Button.tsx | One tint recipe; danger at 15/30/40 | Style |
| A25 | Footer buttons ignore the sizes | WarningModal, DrawerPanel, LinkCharacterModal, ScannerModals | h-auto py-2.5 (about 40px) by hand | Done (decision 43) |
| A26 | Disabled dimmed twice | Pagination.tsx, ScoreEditCells, ExceptionsTab tick | Variant swap or /35 colour on top of opacity-40 | Done (decision 43) |
| A27 | Pressed or toggled button | Button.tsx pressed prop | aria-pressed set, no visible state | Done (decision 43) |
| A28 | Buttons built by hand | Login Discord link, Header switch and log out, View Results, issue card actions, Last Scan | Hand-set paddings, 18px issue buttons, raw red-400 hover | Done (decision 43) |
| A29 | Close buttons | Drawer, FilterSidebar, Notifications, ActionLogTab details, Header profile | Boxed X 16, bare X 14, faint X 10, round red-hover X 11, none | Done (decision 43) |
| A30 | Account panel on a phone has no close | Header.tsx profile panel | Closes by scrim or Escape only | Done (decision 43) |
| A31 | Keyboard focus ring | Button, Checkbox, ViewSwitch, SortableHead and the controls without one | 1px ring in the control's colour; none on inline buttons, nav, header, search, CopyId, Discord link | Done (decision 43) |
| A32 | Text field padding | ScannerModals inputs, scanner read-only field | px-3 py-2; read-only has its own dim look | Done (decision 43) |
| A33 | Field states: focused, invalid, disabled | FIELD_EDGE, inputCls | Decision 42; their look is on Small states | Decided |
| A34 | Error and found lines under fields | RenameModal, TransferModal, LinkCharacterModal, ScoreEditCells | -mt hacks; text-green-400 beside text-success | Done (decision 43) |
| A35 | Select edge | Select.tsx | Grey 20%, kept by decision 42 | Decided |
| A36 | Select disabled and invalid | Select.tsx | Neither exists | Done (decision 43) |
| A37 | Select colour dot and avatar sizes | Select.tsx | Avatar 4 in the trigger, 5 in the list | Done (decision 43) |
| A38 | Date picker hover edge | DatePicker.tsx | Grey 60% on hover and open (decision 42) | Decided |
| A39 | Date picker weekday heads and clear X | DatePicker.tsx | 10px at tertiary/40; clear X red at rest | Done (decision 43) |
| A40 | Checkbox edge, hover and disabled | Checkbox.tsx | Edge 25%, hover white/[3%], no disabled | Done (decision 43) |
| A41 | Pills and counts | Badge, SectionHeader count, ViewSwitch count, scanner chips | Five pill styles | Done (decision 43) |
| A42 | Confirm dialog shell | WarningModal.tsx | Icon circle, title, type-to-confirm, focus trap, Escape, focus return | Style |
| A43 | A dialog on a phone | WarningModal, ScannerModals, Drawer | Centred card with 16px margin; scanner dialogs fixed width | Owner, round 5 |
| A44 | Scanner dialogs off the shared shell | scanner/ScannerModals.tsx | Four hand-built dialogs: no icon, no motion, buttons small and reversed | Done (decision 43) |
| A45 | Footer button order | ScannerModals, BatchPopup | Scanner dialogs put Cancel first | Done (decision 43) |
| A46 | Right-hand panels | Drawer, FilterSidebar, Header profile panel | Three headers, three scrims, two edges | Done (decision 43) |
| A47 | Creating a record | Drawer.tsx, DrawerPanel.tsx | Right drawer, full screen on a phone | Style |
| A48 | Toast | Notifications.tsx | Card 320, icon ring, progress bar, live regions | Style |
| A49 | Toast on a small phone and over the batch bar | Notifications.tsx, BatchPopup.tsx | Clipped at 320; covers the batch bar at 375; timer never pauses | Done (decision 43) |
| A50 | Undo after a delete | usePendingDeletes, Notifications | On Small states | Decided |
| A51 | Loading look | Spinner.tsx, ListPanel, Dashboard Bar, App.tsx fallbacks | Spinner on lists, pulsing bars on the dashboard, 'Loading...' text, blank fallbacks | Owner, round 4 |
| A52 | First paint and session check | index.html, App.tsx ProtectedRoute, Login.tsx | Blank dark page; login form flashes before the redirect | Done (decision 43) |
| A53 | Busy cue with reduced motion | Spinner.tsx, Notifications.tsx, timers | Spinner freezes into a still icon; countdown jumps to empty; closing overlays block clicks 200 to 300ms | Done (decision 43) |
| A54 | Empty state copies | EmptyState, Dashboard Notice, ListPanel error, detail pages, scanner | Three hand copies; no action slot | Done (decision 43), except: the Member dashboard notice waits on its round |
| A55 | Tooltips | Tooltip.tsx once, native title 29 times | Two systems | Style: native title plus aria-label; Tooltip only for file names (A6) |
| A56 | Session expired | AuthContext, lists, scanner | Lists say Couldn't load; scanner shows a generic toast; Login says nothing | Done (decision 43) |
| A57 | 404 and crash | App.tsx catch-all | Unknown address jumps home silently; no error boundary | Done (decision 43) |
| A58 | Form that can't be sent yet | DrawerPanel, LinkCharacterModal | Create disabled with no reason | Done (decision 43) |

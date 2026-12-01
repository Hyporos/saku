# Webapp theme and shared parts

Last updated: 2026-12-01

The panel's tokens, the rule that components use them, and the shared way overlays move. Part of [webapp.md](webapp.md). The values live in `apps/webapp/tailwind.config.js` and, for shape and motion, `apps/webapp/src/lib/tokens.ts`, which the config reads; code that waits on an animation reads the same numbers. Pick rounds use the same values ([design/page-lib](../design/page-lib/README.md)). Brian's rule for small details is [decision 43](decisions/34-on.md#43-small-inconsistent-details-are-fixed-to-match-missing-states-are-built-to-match-and-only-what-changes-the-whole-look-is-asked-2026-12-01); the ten rounds that may change these values are under [Open decisions](decisions.md#open-decisions).

## Tokens

Font Karla (`font-karla`), weights 300 to 600 loaded, no italics; body text white.

### Colour

| Token | Value | What it is for |
|---|---|---|
| `background` | `#292A30` | Page background |
| `panel` | `#222328` | Cards, panels, dialogs, menus, tooltips |
| `tertiary` | `#C2C2C2` | Muted text, dividers |
| `accent` | `#FFC3C5` | Highlights, scores, links, the primary button; the same pink as every Discord message |
| `lavender` | `#E4C6FF` | A second highlight (the owner), used sparingly |
| `danger` | `#A46666` | Red fills and borders; `danger-light` `#C87070` for icons |
| `danger-text` | `#CA7272` | All red text and an invalid field's edge |
| `success` | `#669A68` | Green text, found lines, Finalize and Restore |
| `warn` | `#D4915E` | Orange fills, borders and text; `warn-yellow` `#C8A855` for the yellow tone |
| `info` | `#7FA3C8` | Blue fills, borders and text |
| `discord` | `#5865F2`, hover `#4752C4` | The Discord login button only |

### Contrast tokens (decision 42)

Brian's picks from the hard-to-read text round, measured against `panel` (field edges also against the field's fill, `background`):

| Token | Value | What it is for |
|---|---|---|
| `tertiary-heading` | grey at 65% | Table headers and their sort arrows, the side menu's section names, secondary lines, card titles, the page's "Loading..." (4.57 to 1) |
| `tertiary-icon` | grey at half strength | The resting edit icon; hover turns it pink (3.29 to 1) |
| `danger-icon` | red at 90% | The resting delete icon; hover turns it full red (3.09 to 1) |
| `tertiary-edge` | grey at 35% | Every text field's and the date button's edge (2.25 to 1 on the field, 2.30 on the panel) |
| `accent-edge` | pink at 70% | A focused field's edge |
| `tertiary-edge-off` | grey at 10% | A disabled field's edge |

The field edge is under the 3 to 1 minimum by Brian's choice. Don't raise it. The focused, invalid and disabled edges stay clearly different from the resting one. Red icons other than delete (cancel crosses, warning triangles) keep `danger` and `danger-light`.

Muted text has three steps: `text-tertiary` (body), `tertiary-heading` (secondary lines, card titles) and `text-tertiary/50` (hints, empty lines, "Page N of M"). Floating surfaces have an edge of `border-tertiary/[8%]`, lines inside a panel `/[6%]`, and the rule under a panel header is the `Divider` component (`tertiary/20`).

### Shape, depth and motion

| Token | Value | What it is for |
|---|---|---|
| `rounded-control` | 0.5rem | Buttons, fields, small cards |
| `rounded-panel` | 0.75rem | Panels, popovers, toasts, the user picker |
| `rounded-dialog` | 1rem | Dialogs |
| `shadow-popover` | `0 8px 32px rgba(0,0,0,.5)` | Menus, lists, the date picker, tooltips |
| `shadow-dialog` | `0 6px 24px rgba(0,0,0,.45)` | Dialogs, toasts, the batch bar, the login card |
| `spacing 18` | 4.5rem | Section and card header bars (`h-18`); filter bars are `h-16` |
| `z-sticky` | 10 | Sticky table heads |
| `z-panel-scrim`, `z-panel` | 40, 50 | Side panels and drawers |
| `z-dialog-scrim`, `z-dialog` | 60, 70 | Centred dialogs and the lightbox |
| `z-popover` | 80 | Menus, lists and the date picker, also inside a dialog |
| `z-batch`, `z-toast`, `z-tooltip` | 85, 90, 100 | The batch bar, toasts, tooltips |
| `duration-fast` (the default) | 150ms | Colour and small state changes |
| `duration-popover` | 180ms | Menus, lists, the date picker, the user picker |
| `duration-dialog` | 200ms | Dialogs |
| `duration-panel` | 300ms | Side panels, the phone scrim, the coverage bar, the toast restack |
| easing (the default) | `cubic-bezier(0.4, 0, 0.2, 1)` | Every transition unless it names another |
| `UNMOUNT_SLACK_MS` | 20 | How long an overlay stays mounted after its transition ends |
| `countdown` animation | linear, scaleX 1 to 0 | A toast's time-left bar, shrinking toward its left end |

Other fixed values: icon sizes 24 (empty and error states), 16 (nav and dialog headers), 14 (row actions), 12 (inside buttons) and 10 (chevrons); scrollbar 8px, thumb `tertiary/20`, transparent track (`global.css`); selection `accent/30` with white text, `color-scheme: dark`, no tap highlight.

## Components use tokens and shared parts

A component takes its colour, radius, shadow, layer and duration from the tokens above and never a raw hex, a stock Tailwind colour (`red-400`, `orange-500`) or a hand-set `rounded-lg`, `z-[...]` or `duration-[...]`. A new value becomes a token first (and a row here), then a component uses it.

A component also uses the shared part and never builds its own copy:

- **Dialogs:** `WarningModal` (icon circle, title, message, primary action first, size `lg`, full width), colours `danger`, `warn`, `info`, `success`. Side panels use `Drawer`'s header row and boxed X. The scanner's four dialogs are `WarningModal`s.
- **Buttons:** `Button`, and `buttonClasses` for a link that looks like one (the Discord sign in, the header's switch and log out). Variants `secondary`, `primary`, `danger`, `owner`, `tertiary`, `success`, `warn`, `info`, `discord`, `inline`; sizes `sm`, `md`, `lg`, `full`, `mobile`. An icon goes in Button's icon slot, which holds the vertical nudge once. Disabled is `opacity-40` and nothing else; `pressed` shows the selected look (`bg-accent/10 text-accent`); `loading` shows the spinner. `useBusy` gives a button its loading state while an async action runs.
- **Fields:** `Field` for the label, the control and its error and found lines; `inputCls` and `FIELD_EDGE` for the edge; `Select`, `Checkbox`, `DatePicker` and `AutocompleteInput` take `disabled` and `invalid`.
- **Lists:** `SectionHeader` (title, count `Badge`, loading `…`, `onCreate` button), `SortableHead` for every column head (sentence case; `onSort` optional for a label-only head), `ListPanel` and its `PANEL_HEIGHT`, `RowActions` and `EditActions` for row buttons and the confirm tick and cross, `rowClass` and `openRowProps` for ticked, editing and keyboard-openable rows, `Pagination`, `ViewSwitch`.
- **States:** `EmptyState` (icon, line, optional action), `ErrorState` (triangle, line, Retry), `DetailFallback` for a detail page that is loading or missing, `Spinner`, `Badge` (`neutral`, `warn`, `yellow`, `info`), `StatusCard` and its crash boundary for a page that cannot show what was asked for, `Tooltip` (also shows on keyboard focus), `Divider`.
- **Menus:** `useMenuKeys` for arrows, Home, End and Escape; `usePageTitle` for the tab title (`<Page> · Saku`).

## How overlays mount and unmount

Every overlay (dialog, side panel, menu, list, date picker, batch bar, user picker) mounts and unmounts through one hook, `usePresence(open, duration)` in `src/hooks/usePresence.ts`, with the duration named after its token (`popover`, `dialog`, `panel`):

1. On open it mounts, then two frames later sets `shown`, so the transition runs from the hidden state.
2. On close it clears `shown` and unmounts after the duration plus `UNMOUNT_SLACK_MS`, so the last frame is painted.
3. `useHeld` keeps the last non-empty content while a dialog fades out, so it does not empty before it is gone.
4. Code that waits on an animation (the lightbox, `useModals`, a toast's removal) uses `exitDelay(duration)` from the same file, never its own number.

**Reduce motion** (the system setting): `exitDelay` is 0, so nothing waits on an animation that does not run; the countdown bar is hidden; the spinner shows the word "Loading" beside the still icon; the toast restack is skipped. A component waits on an animation only through these helpers, and styles a still version with Tailwind's `motion-reduce:` variants.

A toast pauses its countdown while hovered or focused (`context/countdown.ts`, with a test). A signed-out session shows no toast: `ProtectedRoute` goes to Login, which says "You were signed out. Sign in again." once.

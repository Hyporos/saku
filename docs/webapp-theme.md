# Webapp theme and shared parts

Last updated: 2026-12-02

The panel's tokens, the rule that components use them, and the shared way overlays move. Part of [webapp.md](webapp.md). The values live in `apps/webapp/tailwind.config.js` and, for shape and motion, `apps/webapp/src/lib/tokens.ts`, which the config reads; code that waits on an animation reads the same numbers. Pick rounds use the same values ([design/page-lib](../design/page-lib/README.md)). Brian's rule for small details is [decision 43](decisions/34-on.md#43-small-inconsistent-details-are-fixed-to-match-missing-states-are-built-to-match-and-only-what-changes-the-whole-look-is-asked-2026-12-01); the look, type, icons and motion are his picks of [decisions 44 to 47](decisions/44-on.md). How things move is in [motion.md](motion.md); the screens built on these parts are in [webapp-screens.md](webapp-screens.md).

## Tokens

Font Karla (`font-karla`), weights 300 to 600 loaded, no italics; body text white. Karla is also the font of the level card and the leaderboard picture the bot draws ([decision 46](decisions/44-on.md#46-karla-everywhere-lucide-icons-medium-titles-2026-12-02)). Page, panel and dialog titles are medium weight at the same sizes; the large brand word Saku beside the logo (login card, bees only card, status card) stays regular.

The look is flat ([decision 44](decisions/44-on.md#44-the-whole-look-stays-done-is-green-2026-12-02)): the page is `background`, panels are `panel` with no edge or shadow, and only what floats (dialogs, messages, menus, the login card) has a thin edge and a shadow. Behind a dialog is a light dim with a 2px blur; behind a drawer a dim in the page colour with more blur.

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
| `success` | `#669A68` | Everything that says done: the toast's tick, ring and time line, the copied mark, found lines, the up trend arrow, the scan counts. Restore and Finalize are pink, not green: they start something, they do not say it is done ([decision 44](decisions/44-on.md#44-the-whole-look-stays-done-is-green-2026-12-02), [decision 54](decisions/51-on.md#54-archived-characters-keep-the-switch-two-line-rows-a-pink-restore-and-an-empty-state-with-room-2026-12-02)) |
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

The field edge is under the 3 to 1 minimum by Brian's choice. Don't raise it. The focused and invalid states stay clearly different from the resting edge ([decision 56](decisions/51-on.md#56-small-states-a-wide-undo-message-clearer-fields-a-bigger-bees-only-picture-and-a-reset-tag-2026-12-02)): focused is a 2px pink edge; invalid is a 2px red edge plus a small warning mark inside the field where the field knows it is invalid (`InvalidMark`, `FieldBox`); disabled sinks into the panel colour with dimmer text and the resting edge. Red icons other than delete (cancel crosses, warning triangles) keep `danger` and `danger-light`.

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
| `duration-fast` (the default) | 120ms | Colour and small state changes |
| `duration-popover` | 150ms | Menus, lists, the date picker, the user picker, tooltips |
| `duration-dialog` | 150ms | Dialogs on a computer, the lightbox, the batch bar and save bar |
| `duration-message` | 150ms | Toasts and their restack |
| `duration-panel` | 200ms | Side panels, bottom sheets, their dims, the coverage bar |
| `duration-draw` (`draw` animation) | 300ms | The dashboard graph drawing in from the left |
| easing (the default) | `cubic-bezier(0.2, 0, 0, 1)` | Every transition unless it names another |
| `UNMOUNT_SLACK_MS` | 20 | How long an overlay stays mounted after its transition ends |
| `countdown` animation | linear, scaleX 1 to 0 | A toast's time-left bar, shrinking toward its left end |

Other fixed values: scrollbar 8px, thumb `tertiary/20`, transparent track (`global.css`); selection `accent/30` with white text, `color-scheme: dark`, no tap highlight.

### Icons

Every icon comes from `src/components/icons.tsx` and nowhere else; an ESLint rule fails an import from `react-icons` anywhere else. They are Lucide, through react-icons' `lu` pack, drawn at one line weight, `ICON_STROKE` 1.75, and sized by a role from `ICON_SIZE` in `lib/tokens.ts` ([decision 46](decisions/44-on.md#46-karla-everywhere-lucide-icons-medium-titles-2026-12-02)):

| Role | Size | What it is for |
|---|---|---|
| `state` | 24 | Empty and error states |
| `nav` | 16 | The side menu, dialog and panel headers |
| `row` | 14 | Row actions |
| `button` | 12 | Inside buttons and beside small text (the default) |
| `chevron` | 10 | Chevrons, sort arrows, small marks |

A number is allowed only for a one-off (a portrait, the checkbox tick, the scanner's drop box, the Discord button). Lucide icons are centred in their box, so no hand nudges on a single icon; Button's icon slot keeps its one. Where Lucide has no twin of a Font Awesome icon the nearest drawing is used. Discord's mark is a brand mark and stays a filled Font Awesome icon (`IconDiscord`). A new icon is added to `icons.tsx` with a name by what it means (`IconUnlink`), not by its drawing.

## Components use tokens and shared parts

A component takes its colour, radius, shadow, layer and duration from the tokens above and never a raw hex, a stock Tailwind colour (`red-400`, `orange-500`) or a hand-set `rounded-lg`, `z-[...]` or `duration-[...]`. A new value becomes a token first (and a row here), then a component uses it.

A component also uses the shared part and never builds its own copy:

- **Dialogs:** `DialogShell` is the one scrim and card of every dialog: a bottom sheet on a phone, the centred card on a computer, sized to the visible part of the screen so the keyboard never hides a button (`useVisibleArea`). `WarningModal` (icon in a tinted circle, title, message, primary action first, full width; its two buttons stack at the narrowest widths) sits on it, colours `red`, `primary`, `owner`. Side panels use `Drawer`'s header row and boxed X. The scanner's four dialogs are `WarningModal`s.
- **Buttons:** `Button`, and `buttonClasses` for a link that looks like one (the Discord sign in, the header's switch and log out). Variants `secondary`, `primary`, `danger`, `owner`, `tertiary`, `warn`, `info`, `discord`, `inline`; sizes `sm`, `md`, `lg`, `full`, `mobile`. An icon goes in Button's icon slot, which holds the vertical nudge once; a small button on a touch screen has a 44px hit area (`hit-area`) without changing its look. Disabled is `opacity-40` and nothing else; `pressed` shows the selected look (`bg-accent/10 text-accent`); `loading` shows the spinner. `useBusy` gives a button its loading state while an async action runs.
- **Fields:** `Field` for the label, the control and its error and found lines; `inputCls` and `FIELD_EDGE` for the edge; `Select`, `Checkbox`, `DatePicker` and `AutocompleteInput` take `disabled` and `invalid`; `Select` also takes `lead` (a small grey word before the choice, as in Sort) and `asTitle` (the choice as a pink title with a small arrow, no box).
- **Lists:** `SectionHeader` (title, count `Badge`, `…` while loading, `onCreate` button), `SortableHead` for every column head (sentence case; `onSort` optional for a label-only head), `ListPanel` (it shows its table while loading, with `SkeletonRows` in the body, and gives an empty list room, centred) and its `PANEL_HEIGHT`, `RowActions` and `EditActions` for row buttons and the confirm tick and cross, `rowClass` and `openRowProps` for ticked, editing and keyboard-openable rows, `Pagination`, `ViewSwitch`.
- **States:** `EmptyState` (icon, line, optional action), `ErrorState` (triangle, line, Retry), `DetailFallback` for a detail page that is loading or missing, `Skeleton` (`Bar`, `SkeletonRows`, `PageSkeleton`), `Spinner` (only for a busy action), `Badge` (`neutral`, `warn`, `yellow`, `info`), `StatusCard` and its crash boundary for a page that cannot show what was asked for, `Tooltip` (also shows on keyboard focus; `desktopOnly` hides it on a phone), `Divider`.
- **On a phone:** see [On a phone](#on-a-phone) below.
- **Menus:** `useMenuKeys` for arrows, Home, End and Escape; `usePageTitle` for the tab title (`<Page> · Saku`).

## How overlays mount and unmount

Every overlay (dialog, side panel, menu, list, date picker, batch bar, user picker) mounts and unmounts through one hook, `usePresence(open, duration)` in `src/hooks/usePresence.ts`, with the duration named after its token (`popover`, `dialog`, `panel`):

1. On open it mounts, then two frames later sets `shown`, so the transition runs from the hidden state.
2. On close it clears `shown` and unmounts after the duration plus `UNMOUNT_SLACK_MS`, so the last frame is painted.
3. `useHeld` keeps the last non-empty content while a dialog fades out, so it does not empty before it is gone.
4. Code that waits on an animation (the lightbox, `useModals`, a toast's removal) uses `exitDelay(duration)` from the same file, never its own number.

**Reduce motion** (the system setting, [motion.md](motion.md#reduce-motion)): `exitDelay` is the same as without it, because the transition still runs, as a fade in place; side panels and sheets fade instead of sliding (`slide`, `rise` and `sheet` in `lib/motion.ts` carry their `motion-reduce:` versions); the global rule in `global.css` cuts only animations (the pulse, the spinner, the graph draw, the countdown); the countdown bar is hidden, the spinner shows the word "Loading" beside the still icon, and the toast restack is skipped. A component waits on an animation only through these helpers, and styles a still version with Tailwind's `motion-reduce:` variants.

`slide(shown, side)` slides a side panel; `rise(shown)` raises a bottom sheet; `sheet(shown)` is a dialog (a sheet on a phone, a fade on a computer); a popover or dialog on a computer fades with `transition-opacity` only.

A toast pauses its countdown while hovered or focused (`context/countdown.ts`, with a test). A signed-out session shows no toast: `ProtectedRoute` goes to Login, which says "You were signed out. Sign in again." once.

## On a phone

The phone patterns every admin screen shares (Brian's picks, [decisions 48 and 49](decisions/44-on.md#48-on-a-phone-dialogs-and-filters-are-bottom-sheets-and-the-admin-header-is-one-bar-2026-12-02)). What each screen does with them is in [webapp-screens.md](webapp-screens.md).

- **One bar:** an admin screen's top on a phone is one 56px bar, `AdminPhoneBar` in `Header.tsx`: the menu, the logo (no word Saku), the section's name and the account picture (`AccountButton`). The 80px header and the admin bar under it show only on a computer. Pages that are not admin screens keep the header.
- **Bottom sheets:** dialogs (`DialogShell`) and the filters (`FilterSidebar`) rise from the bottom edge, full width, rounded on top only, with the page dimmed above them.
- **Two-line rows:** a table on a phone is `PhoneList` (`features/admin/components/PhoneList.tsx`): the table renders with `TABLE_ONLY` (hidden on a phone) and the list inside `PhoneList` (hidden on a computer). A `PhoneRow` has the name on top (pink only where it opens a page), `PhoneLine`s of small grey text split by `PhoneDot`, and the row's buttons at the end. `PhoneListHead` holds the page's tick box and the Sort select, which lists the table's columns; `pickSort` sorts a new field ascending and reverses the one in use, never off. A loading list is ten grey two-line rows.
- **Select all matching:** once every row on the page is ticked and more rows match, `SelectAllLine` offers "Select all N"; once they are all ticked it says "All N are selected." with Clear. The logic is `selectAllOffer` in `features/admin/utils.ts`.
- **Messages:** a toast spans the width of a phone (the Undo message included), a corner card of 320px on a computer.
- **Touch:** every small control keeps a 44px hit area; field text stays 16px on a phone so it does not zoom.
- **Reset tag:** `ResetTag` is a small tag beside a time, with its sentence under the time when tapped.

# Motion

Last updated: 2026-12-02

Every animation in the webapp: what triggers it, what moves, how long and on which curve, and what it does under Reduce motion. The style is Crisp ([decision 47](decisions/44-on.md#47-crisp-motion-and-grey-bars-while-loading-2026-12-02)): plain fades with no rise or growth, for a panel used in short bursts. An animation not listed here is not shipped; a new one gets a row here and a duration from the tokens first. The values live in `apps/webapp/src/lib/tokens.ts` and the shared helpers in `src/lib/motion.ts` and `src/hooks/usePresence.ts` ([webapp-theme.md](webapp-theme.md#how-overlays-mount-and-unmount)). Saku in Discord has no animation.

## The rules

- **One curve:** `cubic-bezier(0.2, 0, 0, 1)` (`EASING`), quick out of the gate and slowing as it lands. The one exception is the toast's time-left bar, which is linear because it is a clock.
- **Durations** (`DURATION`): colour and small state changes 120ms (`fast`, the default); menus and lists (`popover`), dialogs (`dialog`) and messages (`message`) 150ms; side panels and bottom sheets (`panel`) 200ms; the dashboard graph drawing in (`draw`) 300ms.
- **Fade, don't grow:** menus, dialogs, messages, the batch bar and the save bar fade in place. Only side panels and bottom sheets move, and only along the edge they come from.
- **Animate paint, not layout:** opacity, transform and colour. Rows and sections that are removed or swapped change at once.
- **Nothing waits on an animation by its own number:** code that waits for an exit uses `exitDelay(duration)`; an overlay mounts and unmounts through `usePresence`.

## Reduce motion

The system setting `prefers-reduced-motion`. Brian's rule: every change is a short fade and nothing moves.

- The global rule in `global.css` cuts every CSS animation to 0.01ms and one run: the pulse, the spinner, the graph draw and the countdown stop.
- A transition that would move something has a `motion-reduce:` version that fades in place instead (side panels, bottom sheets, the dialog sheet). Fades themselves keep their durations, so a closing overlay waits the same time.
- Transitions that only change colour or opacity keep running.

## Every animation

| Animation | Trigger | What moves | Duration and curve | Reduce motion |
|---|---|---|---|---|
| Colour changes | Hover, focus, press, a field's state, a row's tick | Colour, border and opacity only | 120ms, the curve | Same |
| Popover | A Select, the autocomplete list, the date picker, a menu, the user picker or a tooltip opens or closes | Opacity only | 150ms, the curve | Same |
| Dialog | Any dialog opens or closes, on a computer | The card and its dim fade, no growth or rise | 150ms, the curve | Same |
| Bottom sheet | A dialog or the filters open or close on a phone | Rises from the bottom edge, with its dim fading | 200ms, the curve | Fades in place, no movement |
| Side panel | The drawers, the account panel on a phone and the phone side menu open or close | Slides in from its edge, with its dim fading | 200ms, the curve | Fades in place, no movement |
| Batch bar and save bar | The first row is ticked; a change is made on a character page | Opacity only | 150ms, the curve | Same |
| Toast | A message arrives or leaves | Opacity only | 150ms, the curve | Same |
| Toast restack | A toast leaves and the ones above it close the gap | The others slide down by the gap | 150ms, the curve | Skipped: they jump |
| Toast time left | A message with a timer shows | A line under it shrinks toward its left end | Its own timer, linear; paused while hovered or focused | Hidden |
| Lightbox | A scanner screenshot opens or closes | The dim and the picture fade | 150ms, the curve | Same |
| Graph draw | The dashboard graph appears | A clip opens from the left | 300ms, the curve | Stops: the graph shows at once |
| Grey bars | Anything loads | The bars pulse in opacity | The standard pulse, repeating | Stand still |
| Spinner | A button runs an action, the login button leaves for Discord, the scanner rescans one picture | Turns | Repeating | Stops; the word "Loading" shows beside the still icon |
| Upload progress | A scan is running | The progress dot and the unfinished segments pulse | The standard pulse, repeating | Stand still |
| Coverage bar | A week's coverage changes | The bar grows or shrinks from its left end | 200ms, the curve | No transition |
| Select chevron | A Select or the user picker opens | The chevron turns | 120ms, the curve | No transition |
| Login hand-off | The Discord button is pressed | The label fades out as the spinner shows | 120ms, the curve | The label fades; the spinner is still |

## Loading

Loading is grey bars that take exactly the box of what replaces them, so nothing moves when the data lands ([decision 47](decisions/44-on.md#47-crisp-motion-and-grey-bars-while-loading-2026-12-02)). Parts: `Bar`, `SkeletonRows` and `PageSkeleton` in `components/Skeleton.tsx`.

- A list keeps its header and filter bar and shows ten grey rows with one bar per column, in the cells the real rows use, so a loading row is as tall as a real one. On a phone the same ten rows are two-line grey rows (`PhoneList`).
- A detail page shows its header and cards as bars; a character's level line and picture pulse as bars; the dashboard shows its boxes as bars.
- The session check and the lazy scanner load show the real header plus one panel of a title and rows as bars. The login page's own session check shows the still logo.
- A section header shows only "…" beside its title while its list loads, never a spinner. A screen reader hears "Loading" (or "Loading members") from a status label that is not drawn.
- A bar is a block with a corner radius and the faint grey `tertiary/10`; its width is fixed, so a wide table's auto-sized column heads can sit a few pixels from where they land.
- A spinner stays only where an action is busy (a loading button, one picture being scanned again), never for a page waiting for data.

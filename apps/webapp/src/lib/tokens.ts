// The panel's shared shape and motion values. tailwind.config.js builds its classes from these, and code
// that waits on an animation reads the same numbers, so a pick changes one line here.

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

// Milliseconds (Crisp, decision 47): colour and small state changes, then menus, dialogs, messages,
// side panels, and the dashboard graph drawing in from the left
export const DURATION = {
  fast: 120,
  popover: 150,
  dialog: 150,
  message: 150,
  panel: 200,
  draw: 300,
} as const;

export type DurationName = keyof typeof DURATION;

// The one curve every transition uses: quick out of the gate, slowing as it lands
export const EASING = "cubic-bezier(0.2, 0, 0, 1)";

// An overlay stays mounted this long after its exit transition ends, so the last frame is painted
export const UNMOUNT_SLACK_MS = 20;

export const RADIUS = {
  control: "0.5rem", // buttons, fields, small cards
  panel: "0.75rem", // panels, popovers, toasts
  dialog: "1rem", // dialogs
} as const;

export const SHADOW = {
  popover: "0 8px 32px rgba(0, 0, 0, 0.5)", // menus, lists, the date picker, tooltips
  dialog: "0 6px 24px rgba(0, 0, 0, 0.45)", // dialogs, toasts, the batch bar, the login card
} as const;

// Stacking layers, lowest first
export const LAYER = {
  sticky: 10, // sticky table heads
  "panel-scrim": 40,
  panel: 50, // side panels and drawers
  "dialog-scrim": 60,
  dialog: 70, // centred dialogs and the lightbox
  popover: 80, // menus, lists and the date picker, also inside a dialog
  batch: 85, // the batch bar
  toast: 90,
  tooltip: 100,
} as const;

// Icons (Lucide, decision 46): one line weight, and a size per role
export const ICON_STROKE = 1.75;

export const ICON_SIZE = {
  state: 24, // empty and error states
  nav: 16, // the side menu, dialog and panel headers
  row: 14, // row actions
  button: 12, // inside buttons and beside small text
  chevron: 10, // chevrons, sort arrows, small marks
} as const;

export type IconSizeName = keyof typeof ICON_SIZE;

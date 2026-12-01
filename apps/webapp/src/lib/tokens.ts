// The panel's shared shape and motion values. tailwind.config.js builds its classes from these, and code
// that waits on an animation reads the same numbers, so a pick changes one line here.

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

// Milliseconds: fast for colour and small state changes, then popovers, dialogs and side panels
export const DURATION = {
  fast: 150,
  popover: 180,
  dialog: 200,
  panel: 300,
} as const;

export type DurationName = keyof typeof DURATION;

// The one easing every transition uses unless it names another
export const EASING = "cubic-bezier(0.4, 0, 0.2, 1)";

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

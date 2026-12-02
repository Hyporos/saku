import { cn } from "./utils";

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

// How the panel moves (Crisp, decision 47): menus, dialogs, messages and the batch bar fade with no rise
// or growth; side panels slide in from their edge. With Reduce motion a side panel fades in place instead,
// so every change is a short fade and nothing moves.

// A side panel sliding in from the right or left edge
export const slide = (shown: boolean, from: "right" | "left") =>
  cn(
    "transition-[transform,opacity,visibility] duration-panel",
    shown
      ? "translate-x-0 opacity-100"
      : cn(
          from === "right" ? "translate-x-full" : "-translate-x-full",
          "motion-reduce:translate-x-0 motion-reduce:opacity-0 motion-reduce:invisible"
        )
  );

// A bottom sheet (decision 48: the filters on a phone) rising from the bottom edge, as a side panel slides
// in from its own. No transform once open, so a fixed calendar inside it is placed against the page.
export const rise = (shown: boolean) =>
  cn(
    "transition-[transform,opacity,visibility] duration-panel",
    shown
      ? "transform-none opacity-100"
      : "translate-y-full motion-reduce:translate-y-0 motion-reduce:opacity-0 motion-reduce:invisible"
  );

// A dialog (decision 48): on a phone a bottom sheet that rises like the filter sheet; on a computer the
// centred card, fading over the dialog token.
export const sheet = (shown: boolean) =>
  cn(
    "transition-[transform,opacity,visibility] duration-panel md:duration-dialog",
    shown
      ? "transform-none opacity-100"
      : cn(
          "md:opacity-0",
          "max-md:translate-y-full max-md:motion-reduce:translate-y-0 max-md:motion-reduce:opacity-0 max-md:motion-reduce:invisible"
        )
  );

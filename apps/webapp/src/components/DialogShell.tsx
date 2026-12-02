import type { HTMLAttributes } from "react";
import { cn } from "../lib/utils";
import { sheet } from "../lib/motion";
import { usePresence } from "../hooks/usePresence";
import { useVisibleArea } from "../hooks/useVisibleArea";
import DialogPanel from "./DialogPanel";

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

interface DialogShellProps extends HTMLAttributes<HTMLDivElement> {
  open: boolean;
  onClose: () => void;
}

/**
 * Every dialog's scrim and card (decision 48). On a phone the card is a bottom sheet: full width, rounded
 * on top only, rising from the bottom edge. On a computer it is the centred card. The caller sets the
 * card's inside (padding, layout) and its width on a computer through className.
 */
const DialogShell = ({ open, onClose, className, children, ...rest }: DialogShellProps) => {
  // The sheet rises over the panel token; on a computer the card fades sooner, inside the same wait
  const { mounted, shown } = usePresence(open, "panel");
  // On a phone the sheet sits on the visible part of the page, so the keyboard never hides its buttons
  const area = useVisibleArea(mounted);
  if (!mounted) return null;

  return (
    <>
      <div
        className={cn(
          "fixed inset-0 bg-black/40 backdrop-blur-[2px] z-dialog-scrim transition-opacity duration-panel md:duration-dialog",
          shown ? "opacity-100" : "opacity-0"
        )}
        onClick={onClose}
      />

      <div
        data-sheet
        className="fixed inset-0 flex items-end md:items-center justify-center z-dialog pointer-events-none"
        style={area ? { top: area.top, height: area.height, bottom: "auto" } : undefined}
      >
        <DialogPanel
          open={open}
          onClose={onClose}
          {...rest}
          className={cn(
            "bg-panel border border-tertiary/[8%] shadow-dialog pointer-events-auto w-full",
            "rounded-t-dialog border-b-0 md:rounded-dialog md:border-b md:mx-4",
            sheet(shown),
            className
          )}
        >
          {children}
        </DialogPanel>
      </div>
    </>
  );
};

export default DialogShell;

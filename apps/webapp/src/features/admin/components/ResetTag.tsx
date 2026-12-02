import { useId, useState } from "react";
import { cn } from "../../../lib/utils";

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

interface ResetTagProps {
  /** The tag's word ("Reset"). */
  label: string;
  /** The sentence it opens: why the time moves. */
  note: string;
  /** The schedule the tag sits beside. */
  children: React.ReactNode;
}

/** A schedule that follows the game's reset (decision 56): a small tag beside the time; tapping it, or
 *  Enter or Space on it, shows the sentence under the time, so the row stays short until asked. */
export const ResetTag = ({ label, note, children }: ResetTagProps) => {
  const [open, setOpen] = useState(false);
  const noteId = useId();
  return (
    <>
      <span>
        {children}
        <button
          type="button"
          onClick={(e) => { e.stopPropagation(); setOpen((o) => !o); }}
          onKeyDown={(e) => { if (e.key === "Escape" && open) { e.stopPropagation(); setOpen(false); } }}
          aria-expanded={open}
          aria-controls={noteId}
          className={cn(
            "hit-area relative inline-flex items-center ml-2 align-[0.08em] rounded-full border px-2 text-xs leading-normal bg-background transition-colors",
            "focus:outline-none focus-visible:ring-1 focus-visible:ring-accent/50",
            open ? "border-accent/40 text-accent" : "border-tertiary/20 text-tertiary hover:text-white"
          )}
        >
          {label}
        </button>
      </span>
      <p
        id={noteId}
        hidden={!open}
        className="mt-2 max-w-[13rem] bg-panel border border-tertiary/[8%] rounded-panel shadow-popover px-2.5 py-2 text-xs leading-relaxed text-tertiary/90"
      >
        {note}
      </p>
    </>
  );
};

import { FaTrash, FaUnlink } from "react-icons/fa";
import { cn } from "../../../lib/utils";
import { Button } from "../../../components/Button";
import { usePresence } from "../../../hooks/usePresence";

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

interface BatchPopupProps {
  count: number;
  onDelete: () => void;
  onClear: () => void;
  /** Characters unlink rather than delete. */
  unlink?: boolean;
}

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

// Floating bottom-right popup that appears when rows are selected.
// Toasts (the toast layer) always render above this (the batch layer).
export const BatchPopup = ({ count, onDelete, onClear, unlink = false }: BatchPopupProps) => {
  const isActive = count > 0;
  const { mounted, shown: visible } = usePresence(isActive, "dialog");

  if (!mounted) return null;

  return (
    <div
      data-batch-bar
      className={cn(
        "fixed bottom-5 left-1/2 -translate-x-1/2 z-batch bg-panel border border-tertiary/[8%] rounded-panel px-6 py-3 shadow-dialog flex items-center gap-6 transition-all duration-dialog",
        visible ? "opacity-100 translate-y-0 scale-100" : "opacity-0 translate-y-2 scale-95"
      )}
    >
      <span className="text-sm text-accent font-medium tabular-nums">{count} selected</span>
      <div className="w-px h-4 bg-tertiary/20" />
      <Button
        variant="danger"
        onClick={onDelete}
        icon={unlink ? <FaUnlink size={12} /> : <FaTrash size={12} />}
        className="hit-area h-auto py-0 border-0 bg-transparent text-sm hover:bg-transparent"
      >
        {unlink ? "Unlink Selected" : "Delete Selected"}
      </Button>
      <div className="w-px h-4 bg-tertiary/20" />
      <Button
        variant="tertiary"
        onClick={onClear}
        className="hit-area h-auto py-0 border-0 text-sm"
      >
        Clear
      </Button>
    </div>
  );
};

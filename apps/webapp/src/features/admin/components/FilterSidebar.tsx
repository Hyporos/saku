import type { ReactNode } from "react";
import { FaTimes, FaFilter } from "react-icons/fa";
import { cn } from "../../../lib/utils";
import { Button } from "../../../components/Button";
import DialogPanel from "../../../components/DialogPanel";
import { usePresence } from "../../../hooks/usePresence";

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

interface FilterSidebarProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  // Dot indicator shown on the trigger button when at least one filter is active
  hasActiveFilters?: boolean;
  // When provided, a pinned "Clear Filters" footer button is shown
  onClear?: () => void;
  children: ReactNode;
}

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

// Right-side sliding panel for mobile filter controls.
// Sits on the side panel layer, with the drawers and the phone menus.
export const FilterSidebar = ({
  isOpen,
  onClose,
  title = "Filters",
  hasActiveFilters = false,
  onClear,
  children,
}: FilterSidebarProps) => {
  const { mounted, shown: animating } = usePresence(isOpen, "panel");

  if (!mounted) return null;

  return (
    <>
      {/* Backdrop */}
      <div
        className={cn(
          "fixed inset-0 bg-black/60 z-panel-scrim transition-opacity duration-panel",
          animating ? "opacity-100" : "opacity-0"
        )}
        onClick={onClose}
      />

      {/* Panel */}
      <DialogPanel
        open={isOpen}
        onClose={onClose}
        className={cn(
          "fixed right-0 top-0 h-full w-[280px] bg-panel border-l border-tertiary/[8%] z-panel flex flex-col transition-transform duration-panel",
          animating ? "translate-x-0" : "translate-x-full"
        )}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 md:px-8 py-5 border-b border-tertiary/[8%] flex-shrink-0">
          <div className="flex items-center gap-2.5">
            <FaFilter size={16} className="text-tertiary-heading mb-0.5" />
            <h2 className="text-xl">{title}</h2>
            {hasActiveFilters && (
              <span className="w-1.5 h-1.5 rounded-full bg-accent flex-shrink-0" />
            )}
          </div>
          <Button variant="tertiary" size="mobile" onClick={onClose} aria-label="Close filters">
            <FaTimes size={16} />
          </Button>
        </div>

        {/* Filter controls — passed as children */}
        <div className="flex-1 overflow-y-auto px-5 py-5 flex flex-col gap-5">
          {children}
        </div>

        {/* Clear Filters — pinned at bottom, same container style as Log out / Refresh */}
        {onClear && (
          <div className="border-t border-tertiary/[8%] p-4 flex-shrink-0">
            <Button
              variant="secondary"
              size="full"
              icon={<FaTimes size={12} />}
              onClick={() => { onClear!(); onClose(); }}
            >
              Clear Filters
            </Button>
          </div>
        )}
      </DialogPanel>
    </>
  );
};

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

// Trigger button rendered inline in the filter bar row — icon only, square.
export const FilterTrigger = ({
  onClick,
  hasActiveFilters = false,
  className,
}: {
  onClick: () => void;
  hasActiveFilters?: boolean;
  className?: string;
}) => (
  <Button
    variant="secondary"
    size="mobile"
    onClick={onClick}
    title="Filters"
    aria-label="Filters"
    aria-haspopup="dialog"
    className={cn("relative flex-shrink-0", className)}
  >
    <FaFilter size={12} />
    {hasActiveFilters && (
      <span className="absolute top-0.5 right-0.5 w-1.5 h-1.5 rounded-full bg-accent" />
    )}
  </Button>
);

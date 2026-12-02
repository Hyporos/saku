import { Button } from "../../../components/Button";
import { useBusy } from "../../../hooks/useBusy";
import { usePresence } from "../../../hooks/usePresence";
import { cn } from "../../../lib/utils";
import { FLOATING_BAR } from "./BatchPopup";

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

interface SaveBarProps {
  /** Something on the page changed and is not saved yet. */
  open: boolean;
  onDiscard: () => void;
  onSave: () => unknown;
}

// The save bar (decision 50): shows as soon as anything changed, on the batch bar's surface.
// Full width on a phone with 16px at the sides; centred on a computer, as the batch bar is.
export const SaveBar = ({ open, onDiscard, onSave }: SaveBarProps) => {
  const { mounted, shown } = usePresence(open, "dialog");
  const [saving, runSave] = useBusy();
  if (!mounted) return null;
  return (
    <div
      role="region"
      aria-label="Unsaved changes"
      className={cn(
        FLOATING_BAR,
        "left-4 right-4 md:left-1/2 md:right-auto md:-translate-x-1/2 flex items-center gap-4 py-3 pr-4 pl-5",
        shown ? "opacity-100" : "opacity-0 pointer-events-none"
      )}
    >
      <p className="flex-1 text-sm text-tertiary md:whitespace-nowrap">Unsaved changes</p>
      <div className="flex gap-2 shrink-0">
        <Button variant="secondary" size="sm" onClick={onDiscard} disabled={saving}>
          Discard
        </Button>
        <Button variant="primary" size="sm" loading={saving} onClick={() => runSave(onSave)}>
          Save
        </Button>
      </div>
    </div>
  );
};

import { IconCheck, IconMinus } from "./icons";
import { cn } from "../lib/utils";

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

interface CheckboxProps {
  checked: boolean;
  onChange: () => void;
  // Renders a dash — used for "select all" when only some rows are selected
  indeterminate?: boolean;
  // Dimmed and out of reach, like a disabled button
  disabled?: boolean;
  className?: string;
}

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

const Checkbox = ({ checked, onChange, indeterminate = false, disabled, className }: CheckboxProps) => (
  <button
    type="button"
    role="checkbox"
    aria-checked={indeterminate ? "mixed" : checked}
    disabled={disabled}
    onClick={(e) => {
      e.stopPropagation();
      onChange();
    }}
    className={cn(
      "hit-area relative w-4 h-4 rounded flex items-center justify-center flex-shrink-0 border transition-colors duration-fast",
      "focus:outline-none focus-visible:ring-1 focus-visible:ring-accent/50 disabled:opacity-40 disabled:pointer-events-none",
      checked || indeterminate
        ? "bg-accent border-accent"
        : "bg-transparent border-tertiary-edge hover:border-tertiary/50 hover:bg-tertiary/[8%]",
      className
    )}
  >
    <span
      className={cn(
        "flex items-center justify-center transition-opacity duration-fast",
        checked || indeterminate ? "opacity-100" : "opacity-0"
      )}
    >
      {indeterminate
        ? <IconMinus size={8} className="text-panel" />
        : <IconCheck size={8} className="text-panel" />}
    </span>
  </button>
);

export default Checkbox;

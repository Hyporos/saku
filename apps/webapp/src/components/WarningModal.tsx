import { IconWarning } from "./icons";
import { useState, useEffect, useId, type ReactNode } from "react";
import { cn, FIELD_EDGE } from "../lib/utils";
import { Button } from "./Button";
import DialogShell from "./DialogShell";

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

// "red"     — destructive actions (delete, remove)
// "primary" — miscellaneous confirmations
// "owner"   — owner-only actions (clear log, etc.)
type DialogColorVariant = "red" | "primary" | "owner";

const colorVariantStyles: Record<
  DialogColorVariant,
  { iconBg: string; btnVariant: "danger" | "primary" | "owner" }
> = {
  red:     { iconBg: "bg-danger/10", btnVariant: "danger"  },
  primary: { iconBg: "bg-accent/10",    btnVariant: "primary" },
  owner:   { iconBg: "bg-lavender/10",  btnVariant: "owner"   },
};

const defaultIconColor: Record<DialogColorVariant, string> = {
  red:     "text-danger",
  primary: "text-accent",
  owner:   "text-lavender",
};

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

interface WarningModalProps {
  isOpen: boolean;
  // "confirm" — single click to confirm.
  // "sensitive" — user must type a word before confirming.
  variant?: "confirm" | "sensitive";
  // Color scheme for the icon circle and confirm button.
  colorVariant?: DialogColorVariant;
  // Custom icon node (defaults to IconWarning styled per colorVariant).
  icon?: ReactNode;
  title: ReactNode;
  description: string;
  /** Extra content rendered between the description and the action buttons */
  children?: ReactNode;
  confirmLabel?: string;
  // Word the user must type in the sensitive variant to enable confirm (default: "delete")
  confirmWord?: string;
  /** Externally disables the confirm button (combined with AND with internal canConfirm) */
  confirmDisabled?: boolean;
  /** Loading state on the confirm button */
  confirmLoading?: boolean;
  // Legacy: forces "red" colorVariant when true (ignored if colorVariant is set explicitly)
  confirmDanger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

const WarningModal = ({
  isOpen,
  variant = "confirm",
  colorVariant,
  icon,
  title,
  description,
  children,
  confirmLabel = "Delete",
  confirmWord,
  confirmDisabled = false,
  confirmLoading,
  confirmDanger = false,
  onConfirm,
  onCancel,
}: WarningModalProps) => {
  const [confirmInput, setConfirmInput] = useState("");
  const descId = useId();
  const inputId = useId();

  useEffect(() => {
    if (isOpen) setConfirmInput("");
  }, [isOpen]);

  const word = confirmWord ?? "delete";
  const canConfirm =
    (variant === "confirm" || confirmInput.toLowerCase() === word.toLowerCase()) &&
    !confirmDisabled;

  // colorVariant takes priority; legacy confirmDanger + sensitive both fall back to "red"
  const effectiveVariant: DialogColorVariant =
    colorVariant ?? ((confirmDanger || variant === "sensitive") ? "red" : "primary");
  const styles = colorVariantStyles[effectiveVariant];
  const resolvedIcon = icon ?? (
    <IconWarning size="nav" className={defaultIconColor[effectiveVariant]} />
  );

  return (
    <DialogShell
      open={isOpen}
      onClose={onCancel}
      aria-describedby={descId}
      className="p-6 pb-9 md:p-8 md:w-[440px] flex flex-col gap-4"
    >
          {/* Icon + title on one row */}
          <div className="flex items-center gap-3.5">
            <div className={cn(
              "flex-shrink-0 w-9 h-9 rounded-full flex items-center justify-center",
              styles.iconBg
            )}>
              {resolvedIcon}
            </div>
            <h3 className="text-lg font-medium leading-tight">{title}</h3>
          </div>

          {/* Description — separate row, not grouped with title */}
          <p id={descId} className="text-sm text-tertiary leading-relaxed">{description}</p>

          {/* Sensitive variant — type-to-confirm input */}
          {variant === "sensitive" && (
            <div className="flex flex-col gap-2">
              <label htmlFor={inputId} className="text-xs text-tertiary uppercase tracking-wide font-medium">
                Type <span className="text-white font-semibold">{word}</span> to confirm
              </label>
              <input
                id={inputId}
                data-autofocus
                value={confirmInput}
                onChange={(e) => setConfirmInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && canConfirm && onConfirm()}
                className={cn("bg-background rounded-control px-4 py-2.5 text-sm text-white transition-colors w-full", FIELD_EDGE)}
                placeholder={word}
                autoComplete="off"
                spellCheck={false}
              />
            </div>
          )}

          {/* Extra content (checkboxes, form fields, etc.) rendered between input and actions */}
          {children}

          {/* Actions */}
          {/* Side by side; on the narrowest phones a long label puts them one under the other */}
          <div className="flex flex-wrap gap-3 mt-1">
            <Button
              variant={styles.btnVariant}
              onClick={onConfirm}
              disabled={!canConfirm}
              loading={confirmLoading}
              size="lg"
              className="hit-area flex-1 min-w-fit whitespace-nowrap transition-[opacity,color,background-color,border-color] duration-fast"
            >
              {confirmLabel}
            </Button>
            <Button
              variant="secondary"
              onClick={onCancel}
              data-autofocus={variant === "confirm" || undefined}
              size="lg"
              className="hit-area flex-1 min-w-fit whitespace-nowrap"
            >
              Cancel
            </Button>
          </div>
    </DialogShell>
  );
};

export default WarningModal;

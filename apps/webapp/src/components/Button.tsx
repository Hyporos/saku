import { type ReactNode, type ButtonHTMLAttributes } from "react";
import { FaSpinner } from "react-icons/fa";
import { cn } from "../lib/utils";
import { buttonClasses, type ButtonSize, type ButtonVariant } from "./buttonClasses";

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Icon rendered to the left of the label */
  icon?: ReactNode;
  /** Displays a spinning spinner and disables the button during async operations */
  loading?: boolean;
  /** Marks the button as toggled on: sets aria-pressed and shows the selected look of the view switch */
  pressed?: boolean;
}

/**
 * General-purpose button.
 *
 * Variants:  secondary (default) | primary | danger | owner | tertiary (ghost) | success | warn | info | discord | inline (no chrome)
 * Sizes:     sm | md (default) | lg | full | mobile (icon-only square)
 * Props:     icon — node rendered left of label
 *            loading — shows spinner, disables interaction
 *            pressed — aria-pressed toggle state (for toggle buttons), shown in pink like the view switch
 */
export const Button = ({
  variant = "secondary",
  size = "md",
  icon,
  loading,
  pressed,
  children,
  className,
  disabled,
  ...rest
}: ButtonProps) => (
  <button
    disabled={disabled || loading}
    aria-pressed={pressed}
    aria-busy={loading || undefined}
    className={buttonClasses({ variant, size, pressed, className })}
    {...rest}
  >
    <span
      className={cn(
        "inline-flex items-center justify-center w-full gap-2 transition-opacity duration-fast",
        loading ? "opacity-0" : "opacity-100"
      )}
    >
      {/* The one place an icon is nudged onto the text's middle */}
      {icon && <span className="inline-flex mb-0.5 shrink-0">{icon}</span>}
      {children}
    </span>

    {loading && (
      <span className="absolute inset-0 flex items-center justify-center pointer-events-none">
        <FaSpinner className="animate-spin" size={14} />
      </span>
    )}
  </button>
);

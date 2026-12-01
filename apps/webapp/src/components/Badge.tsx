import { cn } from "../lib/utils";

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

export type BadgeVariant = "green" | "red" | "primary" | "neutral" | "warn" | "yellow" | "info";

export interface BadgeProps {
  variant: BadgeVariant;
  children: React.ReactNode;
  className?: string;
}

const variantClasses: Record<BadgeVariant, string> = {
  green:   "bg-success/15 text-success border-success/30",
  red:     "bg-danger/15 text-danger-text border-danger/30",
  primary: "bg-accent/10 text-accent/70 border-accent/25",
  neutral: "bg-background text-tertiary border-tertiary/20", // counts
  warn:    "bg-warn/15 text-warn border-warn/30",
  yellow:  "bg-warn-yellow/15 text-warn-yellow border-warn-yellow/30",
  info:    "bg-info/15 text-info border-info/30",
};

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

/**
 * Small pill-shaped badge for labelling categories or statuses.
 *
 * Variants: green | red | primary | neutral (counts) | warn | yellow | info
 */
const Badge = ({ variant, children, className }: BadgeProps) => (
  <span
    className={cn(
      "inline-flex items-center text-xs rounded-full px-2 py-0.5 border",
      variantClasses[variant],
      className
    )}
  >
    {children}
  </span>
);

export default Badge;

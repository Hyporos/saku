import { cn } from "../lib/utils";

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

export type ButtonVariant = "secondary" | "primary" | "danger" | "owner" | "tertiary" | "success" | "warn" | "info" | "discord" | "inline";
export type ButtonSize    = "sm" | "md" | "lg" | "full" | "mobile";

const variantClasses: Record<ButtonVariant, string> = {
  secondary: "bg-transparent border-tertiary/20 hover:border-tertiary/40 text-tertiary hover:text-white active:bg-tertiary/[8%] focus-visible:ring-1 focus-visible:ring-tertiary/50",
  primary:   "bg-accent/10 hover:bg-accent/15 border-accent/40 text-accent active:bg-accent/25 focus-visible:ring-1 focus-visible:ring-accent/50",
  danger:    "bg-danger/15 hover:bg-danger/30 border-danger/30 hover:border-danger/50 text-danger-text active:bg-danger/40 focus-visible:ring-1 focus-visible:ring-danger/50",
  owner:     "bg-lavender/10 hover:bg-lavender/15 border-lavender/40 text-lavender active:bg-lavender/25 focus-visible:ring-1 focus-visible:ring-lavender/50",
  tertiary:  "bg-transparent border-transparent text-tertiary hover:text-white active:text-white/80 focus-visible:ring-1 focus-visible:ring-tertiary/50",
  success:   "bg-success/10 hover:bg-success/15 border-success/40 text-success active:bg-success/25 focus-visible:ring-1 focus-visible:ring-success/50",
  warn:      "bg-warn/10 hover:bg-warn/15 border-warn/40 text-warn active:bg-warn/25 focus-visible:ring-1 focus-visible:ring-warn/50",
  info:      "bg-info/10 hover:bg-info/15 border-info/40 text-info active:bg-info/25 focus-visible:ring-1 focus-visible:ring-info/50",
  discord:   "bg-discord hover:bg-discord-hover border-discord hover:border-discord-hover text-white focus-visible:ring-1 focus-visible:ring-discord/50",
  // No bg/border/padding — sizing comes from content; colors passed via className
  inline:    "bg-transparent border-transparent active:scale-[1.05] focus-visible:ring-1 focus-visible:ring-tertiary/50 rounded-sm [transition:color_150ms,transform_100ms_ease-out]",
};

const sizeClasses: Record<ButtonSize, string> = {
  sm:     "h-[30px] px-3 text-xs",
  md:     "h-[36px] px-4 text-sm",
  lg:     "h-[42px] px-5 text-sm",
  full:   "w-full h-[36px] px-4 text-sm",
  mobile: "h-7 w-7 p-0 shrink-0 text-xs",
};

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

// A button's classes, for a link that looks like a button (the Discord sign in, the header's switch and log out)
export const buttonClasses = ({
  variant = "secondary",
  size = "md",
  pressed,
  className,
}: { variant?: ButtonVariant; size?: ButtonSize; pressed?: boolean; className?: string }) =>
  cn(
    "relative inline-flex items-center justify-center gap-2 rounded-control border transition-colors",
    "focus:outline-none focus-visible:ring-offset-0",
    "disabled:opacity-40 disabled:cursor-default disabled:pointer-events-none",
    variantClasses[variant],
    pressed && "bg-accent/10 hover:bg-accent/10 text-accent hover:text-accent",
    variant === "inline" ? "p-0 h-auto w-auto leading-none" : sizeClasses[size],
    (variant === "inline" || size === "mobile") && "hit-area",
    className
  );

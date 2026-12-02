import type { ReactNode } from "react";
import { cn } from "../lib/utils";

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

interface TooltipProps {
  text: string;
  children: ReactNode;
  /** The wrapper's own classes (its width, for a child that fills a grid cell). */
  className?: string;
  /** No bubble on a phone, where a tap is not a hover and a wide bubble would push the page sideways. */
  desktopOnly?: boolean;
}

/** Small floating tooltip shown above its child on hover, and while the keyboard is on it. */
const Tooltip = ({ text, children, className, desktopOnly }: TooltipProps) => (
  <div className={cn("relative group/tt inline-block", className)}>
    {children}
    <div className={cn(
      "fixed z-tooltip",
      "px-2.5 py-1.5 rounded-control text-xs text-white/90 whitespace-nowrap shadow-popover",
      "bg-panel border border-tertiary/[8%]",
      "pointer-events-none select-none",
      "opacity-0 group-hover/tt:opacity-100 group-focus-within/tt:opacity-100",
      "transition-opacity duration-popover",
      "bottom-[calc(100%+10px)] left-1/2 -translate-x-1/2",
      desktopOnly && "max-md:hidden",
    )}
    style={{ position: "absolute" }}>
      {text}
      <span className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-panel -mt-px" />
    </div>
  </div>
);

export default Tooltip;

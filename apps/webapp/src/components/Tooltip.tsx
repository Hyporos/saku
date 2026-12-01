import type { ReactNode } from "react";
import { cn } from "../lib/utils";

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

interface TooltipProps {
  text: string;
  children: ReactNode;
}

/** Small floating tooltip shown above its child on hover, and while the keyboard is on it. */
const Tooltip = ({ text, children }: TooltipProps) => (
  <div className="relative group/tt inline-block">
    {children}
    <div className={cn(
      "fixed z-tooltip",
      "px-2.5 py-1.5 rounded-control text-xs text-white/90 whitespace-nowrap shadow-popover",
      "bg-panel border border-tertiary/[8%]",
      "pointer-events-none select-none",
      "opacity-0 translate-y-1 group-hover/tt:opacity-100 group-hover/tt:translate-y-0",
      "group-focus-within/tt:opacity-100 group-focus-within/tt:translate-y-0",
      "transition-all duration-fast ease-out",
      "bottom-[calc(100%+10px)] left-1/2 -translate-x-1/2",
    )}
    style={{ position: "absolute" }}>
      {text}
      <span className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-panel -mt-px" />
    </div>
  </div>
);

export default Tooltip;

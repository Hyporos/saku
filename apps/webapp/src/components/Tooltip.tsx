import type { ReactNode } from "react";
import { cn } from "../lib/utils";

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

interface TooltipProps {
  text: string;
  children: ReactNode;
}

/** Small floating tooltip shown above its child on hover. */
const Tooltip = ({ text, children }: TooltipProps) => (
  <div className="relative group/tt inline-block">
    {children}
    <div className={cn(
      "fixed z-[9999]",
      "px-2.5 py-1.5 rounded-lg text-xs text-white/90 whitespace-nowrap shadow-xl",
      "bg-[#16171b] border border-tertiary/20",
      "pointer-events-none select-none",
      "opacity-0 translate-y-1 group-hover/tt:opacity-100 group-hover/tt:translate-y-0",
      "transition-all duration-150 ease-out",
      "bottom-[calc(100%+10px)] left-1/2 -translate-x-1/2",
    )}
    style={{ position: "absolute" }}>
      {text}
      <span className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-[#16171b] -mt-px" />
    </div>
  </div>
);

export default Tooltip;

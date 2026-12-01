import type { KeyboardEvent } from "react";
import { cn } from "../../../lib/utils";

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

// A table row's look: ticked rows tinted pink, the row being edited a shade darker, the rest on hover
export const rowClass = ({ ticked = false, editing = false }: { ticked?: boolean; editing?: boolean } = {}) =>
  cn(
    "border-t border-tertiary/[6%] transition-colors",
    editing ? "bg-background/40" : ticked ? "bg-accent/[5%]" : "hover:bg-background/40"
  );

// A row that opens a page: it takes tab focus, shows the focus ring and opens on Enter
export const openRowProps = (open: () => void) => ({
  tabIndex: 0,
  onClick: open,
  onKeyDown: (e: KeyboardEvent<HTMLTableRowElement>) => {
    if (e.key === "Enter" && e.target === e.currentTarget) open();
  },
  className: "cursor-pointer focus:outline-none focus-visible:outline focus-visible:outline-1 focus-visible:-outline-offset-1 focus-visible:outline-accent/50",
});

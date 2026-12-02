import type { ReactNode } from "react";
import { IconAlertCircle } from "./icons";

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

// The small warning mark a refused field shows inside its right edge, beside the red edge and the line under it
export const InvalidMark = ({ className }: { className?: string }) => (
  <IconAlertCircle size="row" aria-hidden className={className ?? "flex-shrink-0 text-danger-text"} />
);

// A text field with room for the mark: the field keeps its own classes, the mark sits over its right padding
export const FieldBox = ({ invalid, children }: { invalid?: boolean; children: ReactNode }) => (
  <div className="relative">
    {children}
    {invalid && <InvalidMark className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-danger-text" />}
  </div>
);

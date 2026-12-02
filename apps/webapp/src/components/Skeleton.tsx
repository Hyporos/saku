import { cn } from "../lib/utils";
import Divider from "./Divider";

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

// Loading is pulsing grey bars shaped like what will land (decision 47); with Reduce motion they stand still.

// A grey bar standing in for text or a picture while it loads
export const Bar = ({ className, style }: { className?: string; style?: React.CSSProperties }) => (
  <span aria-hidden style={style} className={cn("block rounded bg-tertiary/10 animate-pulse", className)} />
);

// How many rows a list shows while it loads: a full page
export const SKELETON_ROWS = 10;

// Row to row, the bars vary a little in length, as names do
const SPREAD = [1, 0.85, 1.1, 0.75, 0.95, 1.15, 0.7, 1, 0.85, 1.1];

interface SkeletonRowsProps {
  /** One bar width per data column, in rem; a pair is a cell with a small second line under it. */
  widths: (number | [number, number])[];
  /** The table has a tick column first. */
  select?: boolean;
  /** The table has a row-actions column last. */
  actions?: boolean;
  rows?: number;
  /** The real rows' cell padding, so a loading row is exactly as tall as a real one. */
  cellClassName?: string;
}

/** Table rows of grey bars, one bar per column, in the cells the real rows use. Goes inside a <tbody>. */
export const SkeletonRows = ({ widths, select, actions, rows = SKELETON_ROWS, cellClassName = "py-4" }: SkeletonRowsProps) => (
  <>
    {Array.from({ length: rows }, (_, r) => (
      <tr key={r} aria-hidden className="border-t border-tertiary/[6%]">
        {select && (
          <td className={cn("pl-4 md:pl-6 pr-2", cellClassName)}>
            <Bar className="w-4 h-4" />
          </td>
        )}
        {widths.map((w, c) => {
          const [main, small] = Array.isArray(w) ? w : [w, 0];
          const k = SPREAD[(r + c) % SPREAD.length];
          return (
            <td key={c} className={cn("px-4 md:px-6", cellClassName)}>
              {/* A 20px line, as the real cell's text, holding a 10px bar; a small line is 16px */}
              <span className="flex items-center h-5">
                <Bar className="h-2.5" style={{ width: `${(main * k).toFixed(2)}rem` }} />
              </span>
              {small > 0 && (
                <span className="flex items-center h-4">
                  <Bar className="h-2" style={{ width: `${(small * k).toFixed(2)}rem` }} />
                </span>
              )}
            </td>
          );
        })}
        {actions && <td className={cn("px-4 md:px-6", cellClassName)} />}
      </tr>
    ))}
  </>
);

/** A page on its way (the session check, a page's code still loading): a panel with a title and grey rows. */
export const PageSkeleton = () => (
  <div aria-busy className="bg-panel rounded-panel flex-1 flex flex-col min-h-0 overflow-hidden">
    <div className="flex items-center px-4 md:px-6 h-18 flex-shrink-0">
      <Bar className="h-4 w-32" />
    </div>
    <Divider className="flex-shrink-0" />
    {Array.from({ length: SKELETON_ROWS }, (_, r) => (
      <div key={r} className={cn("flex items-center gap-6 px-4 md:px-6 h-[53px]", r > 0 && "border-t border-tertiary/[6%]")}>
        <Bar className="h-2.5" style={{ width: `${(5 * SPREAD[r]).toFixed(2)}rem` }} />
        <Bar className="h-2.5" style={{ width: `${(6.5 * SPREAD[(r + 1) % SPREAD.length]).toFixed(2)}rem` }} />
        <Bar className="h-2.5 max-md:hidden" style={{ width: `${(4.5 * SPREAD[(r + 2) % SPREAD.length]).toFixed(2)}rem` }} />
      </div>
    ))}
  </div>
);

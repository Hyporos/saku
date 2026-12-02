import type { ReactNode } from "react";
import { cn } from "../../../lib/utils";
import Checkbox from "../../../components/Checkbox";
import Select from "../../../components/Select";
import { Bar, SKELETON_ROWS } from "../../../components/Skeleton";
import { openRowProps, rowClass } from "./rows";
import { pickSort, selectAllOffer } from "../utils";
import type { SortState } from "../types";

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

// A table on a phone (decision 49): every row stacks, the name on top and the rest in small grey lines under
// it, with the row's buttons at the end. A Sort select above the rows takes the column heads' place.
// The computer keeps the table: a tab renders both, the table with TABLE_ONLY and this list inside PhoneList.

export const TABLE_ONLY = "max-md:hidden";

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

interface PhoneListHeadProps {
  /** The tick box that ticks this page, as the table head's does. */
  select?: { checked: boolean; indeterminate: boolean; onChange: () => void };
  /** The columns a list can be sorted by, as the table's heads name them. */
  sortOptions: { label: string; value: string }[];
  sort: SortState | null;
  onSort: (next: SortState) => void;
}

/** The row above a phone list: the page's tick box and the Sort select. */
export const PhoneListHead = ({ select, sortOptions, sort, onSort }: PhoneListHeadProps) => (
  <div className="flex items-center gap-4 px-4 h-14 border-t border-tertiary/[6%]">
    {select && <Checkbox checked={select.checked} indeterminate={select.indeterminate} onChange={select.onChange} />}
    <span className="flex-1" />
    <Select
      compact
      align="right"
      lead="Sort"
      label="Sort"
      placeholder="–"
      options={sortOptions}
      value={sort?.field ?? ""}
      onChange={(field) => onSort(pickSort(sort, field))}
      className="flex-shrink-0"
    />
  </div>
);

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

interface PhoneListProps {
  head: ReactNode;
  /** The "select all" line, under the head. */
  line?: ReactNode;
  loading?: boolean;
  /** How many grey lines a loading row has under its name. */
  loadingLines?: number;
  /** Each grey line's height, when a real line is taller than small text (a badge in it). */
  loadingLineHeights?: string[];
  /** A loading row has a tick box. */
  loadingSelect?: boolean;
  children: ReactNode;
}

/** The phone's list: its head, then the rows (or grey rows shaped like them while they load). */
export const PhoneList = ({ head, line, loading, loadingLines = 1, loadingLineHeights, loadingSelect, children }: PhoneListProps) => (
  <div className="md:hidden">
    {head}
    {line}
    <ul aria-busy={loading || undefined}>
      {loading
        ? Array.from({ length: SKELETON_ROWS }, (_, r) => (
            <li key={r} aria-hidden className="flex items-center gap-4 px-4 py-3.5 border-t border-tertiary/[6%]">
              {loadingSelect && <Bar className="w-4 h-4" />}
              <span className="flex-1 flex flex-col gap-2">
                <span className="flex items-center h-5">
                  <Bar className="h-2.5 bg-accent/30" style={{ width: `${3 + (r % 4) * 0.5}rem` }} />
                </span>
                {Array.from({ length: loadingLines }, (_, l) => (
                  <span key={l} className={cn("flex items-center", loadingLineHeights?.[l] ?? "h-4")}>
                    <Bar className="h-2" style={{ width: `${6 + ((r + l) % 3)}rem` }} />
                  </span>
                ))}
              </span>
            </li>
          ))
        : children}
    </ul>
  </div>
);

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

interface PhoneRowProps {
  /** The row's tick box. */
  lead?: ReactNode;
  /** The row's buttons, at its end. */
  actions?: ReactNode;
  /** The row opens a page when tapped, as the table's row does. */
  onOpen?: () => void;
  ticked?: boolean;
  editing?: boolean;
  /** The name line, then the small grey lines (PhoneLine). */
  children: ReactNode;
}

/** One row on a phone: tick box, the stacked lines, the buttons at the end. */
export const PhoneRow = ({ lead, actions, onOpen, ticked, editing, children }: PhoneRowProps) => {
  const open = onOpen ? openRowProps(onOpen) : null;
  return (
    <li
      {...open}
      className={cn(rowClass({ ticked, editing }), "flex items-center gap-4 px-4 py-3.5", open?.className)}
    >
      {lead && (
        <span className="flex-shrink-0 flex" onClick={(e) => e.stopPropagation()}>
          {lead}
        </span>
      )}
      <div className="flex-1 min-w-0 flex flex-col gap-2">{children}</div>
      {actions && (
        <div className="flex-shrink-0" onClick={(e) => e.stopPropagation()}>
          {actions}
        </div>
      )}
    </li>
  );
};

/** A small grey line under a phone row's name; parts are split by a middle dot (PhoneDot). */
export const PhoneLine = ({ children, className }: { children: ReactNode; className?: string }) => (
  <div className={cn("flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-tertiary/50 min-w-0", className)}>
    {children}
  </div>
);

export const PhoneDot = () => <span aria-hidden>·</span>;

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

interface SelectAllLineProps {
  pageKeys: string[];
  matchingKeys: string[];
  selected: Set<string>;
  onSelect: (keys: Set<string>) => void;
}

/**
 * Ticking all (decision 49): once every row on the page is ticked and more rows match, a line under the
 * head offers every matching row, naming how many; once they are all ticked it says so, with Clear.
 * The batch bar's actions then act on every ticked row, as they do for ticks across pages.
 */
export const SelectAllLine = ({ pageKeys, matchingKeys, selected, onSelect }: SelectAllLineProps) => {
  const offer = selectAllOffer(pageKeys, matchingKeys, selected);
  if (offer === "none") return null;
  const linkCls =
    "text-accent font-medium hover:text-white transition-colors rounded focus:outline-none focus-visible:ring-1 focus-visible:ring-accent/50";
  return (
    <div
      role="status"
      className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 px-4 py-3 border-t border-tertiary/[6%] bg-background/40 text-xs text-tertiary text-center"
    >
      {offer === "offer" ? (
        <>
          <span>All {pageKeys.length} on this page are selected.</span>
          <button type="button" className={linkCls} onClick={() => onSelect(new Set([...selected, ...matchingKeys]))}>
            Select all {matchingKeys.length}
          </button>
        </>
      ) : (
        <>
          <span>All {matchingKeys.length} are selected.</span>
          <button type="button" className={linkCls} onClick={() => onSelect(new Set())}>
            Clear
          </button>
        </>
      )}
    </div>
  );
};

/** The select all line inside a table: one full-width row at the top of its body. */
export const SelectAllRow = ({ colSpan, ...props }: SelectAllLineProps & { colSpan: number }) =>
  selectAllOffer(props.pageKeys, props.matchingKeys, props.selected) === "none" ? null : (
    <tr className={TABLE_ONLY}>
      <td colSpan={colSpan} className="p-0">
        <SelectAllLine {...props} />
      </td>
    </tr>
  );

import type { ReactNode } from "react";
import { cn } from "../../../lib/utils";
import Divider from "../../../components/Divider";
import { SEARCH_BAR_RING } from "./SearchInput";
import { ErrorState } from "./EmptyState";

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

// The standard filter bar under a panel header
export const FILTER_BAR = cn("flex items-center gap-3 px-4 md:px-6 h-16 border-b border-tertiary/[6%] flex-shrink-0", SEARCH_BAR_RING);

// The fixed height of a list panel on a computer; the scanner's result panels share it
export const PANEL_HEIGHT = "md:h-[760px]";

const SCROLL_CLASSES =
  "overflow-y-auto overflow-x-auto md:flex-1 md:min-h-0";

interface ListPanelProps {
  /** Panel header — typically a <SectionHeader>. */
  header: ReactNode;
  /** Filter bar contents (e.g. <SearchInput> + trailing controls), wrapped in the standard bar. */
  filter?: ReactNode;
  /** Full custom filter bar, replacing the standard wrapper. Use for nonstandard layouts. */
  filterBar?: ReactNode;
  /** The rows are on their way: the table shows with its head and grey rows (SkeletonRows in its tbody). */
  loading?: boolean;
  /** The fetch behind this list failed: shows a Retry state instead of the rows or the empty state. */
  error?: boolean;
  onRetry?: () => void;
  isEmpty?: boolean;
  /** Shown in place of the table when isEmpty — typically an <EmptyState>. */
  empty?: ReactNode;
  /** Optional bar rendered above the table (e.g. <BatchPopup>). */
  batchBar?: ReactNode;
  /** Rendered below the table — typically a <Pagination>. */
  pagination?: ReactNode;
  /** The table. */
  children: ReactNode;
}

/**
 * Shared shell for admin list tabs: panel card + header + filter bar + a scrolling
 * table region with loading / empty states and pagination. Keeps the six list tabs
 * structurally identical so only their columns and rows differ.
 */
export const ListPanel = ({
  header,
  filter,
  filterBar,
  loading,
  error,
  onRetry,
  isEmpty,
  empty,
  batchBar,
  pagination,
  children,
}: ListPanelProps) => (
  <div className={cn("bg-panel rounded-panel overflow-visible flex-shrink-0 flex flex-col", PANEL_HEIGHT)}>
    {header}
    <Divider className="flex-shrink-0" />

    {filterBar ??
      (filter && (
        <div className={FILTER_BAR}>
          {filter}
        </div>
      ))}

    {loading ? (
      <>
        <div aria-busy className={cn(SCROLL_CLASSES)}>{children}</div>
        {/* Held, unseen, so the panel is as tall as when the rows land */}
        {pagination && <div aria-hidden className="invisible">{pagination}</div>}
      </>
    ) : error ? (
      <ErrorState message="Couldn't load this list." onRetry={onRetry} className="flex-1 py-12" />
    ) : (
      <>
        {batchBar}
        <div className={cn(SCROLL_CLASSES)}>
          {/* An empty list is given room, centred with space around it (decision 54) */}
          {isEmpty ? <div className="h-full px-6 py-12">{empty}</div> : children}
        </div>
        {pagination}
      </>
    )}
  </div>
);

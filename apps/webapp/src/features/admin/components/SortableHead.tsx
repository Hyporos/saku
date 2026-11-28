import type { ReactNode } from "react";
import { FaChevronUp, FaChevronDown } from "react-icons/fa";
import { cn } from "../../../lib/utils";
import Checkbox from "../../../components/Checkbox";
import type { SortState } from "../types";

interface ColDef {
  label: ReactNode;
  field?: string;
  className?: string;
}

interface SortableHeadProps {
  cols: ColDef[];
  sort: SortState | null;
  onSort: (field: string) => void;
  onSelectAll?: () => void;
  allSelected?: boolean;
  someSelected?: boolean;
  theadClassName?: string;
  trClassName?: string;
  chevronClassName?: string;
  // The empty last cell lines up with a row-actions column
  actionsColumn?: boolean;
}

export const SortableHead = ({
  cols,
  sort,
  onSort,
  onSelectAll,
  allSelected,
  someSelected,
  theadClassName,
  trClassName,
  chevronClassName,
  actionsColumn = true,
}: SortableHeadProps) => (
  <thead className={theadClassName}>
    <tr className={cn("border-t border-tertiary/[6%]", trClassName)}>
      {onSelectAll !== undefined && (
        <th className="pl-6 pr-2 py-3 w-10">
          <Checkbox
            checked={!!allSelected}
            onChange={onSelectAll}
            indeterminate={!allSelected && !!someSelected}
          />
        </th>
      )}
      {cols.map(({ label, field, className: colClass }, idx) => {
        const active = !!field && sort?.field === field;
        const chevron = (
          <span
            aria-hidden
            className={cn(
              "inline-flex items-center leading-none transition-all duration-150",
              active ? "opacity-100" : "opacity-0",
              "group-hover:text-white text-tertiary-heading",
              chevronClassName
            )}
          >
            {active && sort?.dir === "asc"
              ? <FaChevronUp size={9} />
              : <FaChevronDown size={9} />}
          </span>
        );
        return (
          <th
            key={field ?? idx}
            aria-sort={active ? (sort?.dir === "asc" ? "ascending" : "descending") : undefined}
            className={cn(
              "text-left text-xs text-tertiary-heading font-medium uppercase tracking-wide px-6 py-3 select-none",
              colClass,
              field && "relative hover:text-white transition-colors group"
            )}
          >
            {/* Always render the chevron slot to prevent layout shift when it appears */}
            {field ? (
              <button
                type="button"
                onClick={() => onSort(field)}
                className="inline-flex items-center gap-1.5 uppercase tracking-wide before:absolute before:inset-0 before:content-[''] focus:outline-none focus-visible:ring-1 focus-visible:ring-tertiary/40 rounded"
              >
                {label}
                {chevron}
              </button>
            ) : (
              <span className="inline-flex items-center gap-1.5">
                {label}
                {chevron}
              </span>
            )}
          </th>
        );
      })}
      {actionsColumn && <th className="px-6 py-3" />}
    </tr>
  </thead>
);

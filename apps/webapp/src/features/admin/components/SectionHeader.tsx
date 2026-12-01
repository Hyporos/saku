import type { ReactNode } from "react";
import { FaPlus, FaSpinner } from "react-icons/fa";
import Badge from "../../../components/Badge";
import type { Section } from "../types";
import { useAdminContext } from "../context";
import { Button } from "../../../components/Button";

interface SectionHeaderProps {
  title: string;
  count: number;
  /** The count is not known yet: the pill shows "…" and a spinner sits beside it. */
  loading?: boolean;
  canCreate?: boolean;
  createSection?: Section;
  /** Opens something other than the create drawer from the Add New button (Characters links one). */
  onCreate?: () => void;
  /** The label of the create button. */
  createLabel?: string;
  /** h2 for a page's own panel, h3 for a card on a detail page (its name is the h2). */
  level?: "h2" | "h3";
  /** Extra controls rendered before the default create button (or as the sole action). */
  extra?: ReactNode;
}

export const SectionHeader = ({
  title,
  count,
  loading = false,
  canCreate = true,
  createSection,
  onCreate,
  createLabel = "Add New",
  level = "h2",
  extra,
}: SectionHeaderProps) => {
  const { openCreate } = useAdminContext();
  const Heading = level;
  const create = onCreate ?? (createSection ? () => openCreate(createSection) : null);

  return (
    <div className="flex justify-between items-center gap-3 px-4 md:px-6 h-18 flex-shrink-0">
      <div className="flex items-center gap-3 min-w-0">
        <Heading className="text-xl truncate">{title}</Heading>
        <Badge variant="neutral" className="tabular-nums">{loading ? "…" : count}</Badge>
        {loading && <FaSpinner size={14} aria-hidden className="animate-spin text-tertiary/50" />}
      </div>
      <div className="flex items-center gap-2 shrink-0">
        {extra}
        {canCreate && create && (
          <Button
            variant="primary"
            size="mobile"
            onClick={create}
            className="md:h-[30px] md:w-auto md:px-3"
            icon={<FaPlus size={12} />}
          >
            <span className="max-md:sr-only">{createLabel}</span>
          </Button>
        )}
      </div>
    </div>
  );
};

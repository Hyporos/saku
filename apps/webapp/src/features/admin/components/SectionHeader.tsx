import { cn } from "../../../lib/utils";
import { IconPlus } from "../../../components/icons";
import type { ReactNode } from "react";
import Badge from "../../../components/Badge";
import type { Section } from "../types";
import { useAdminContext } from "../context";
import { Button } from "../../../components/Button";

interface SectionHeaderProps {
  title: string;
  count: number;
  /** The count is not known yet: the pill shows "…". */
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
        <Heading className="text-xl font-medium truncate">{title}</Heading>
        <Badge variant="neutral" className={cn("tabular-nums", loading && "min-w-[1.5em] justify-center")}>{loading ? "…" : count}</Badge>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        {extra}
        {canCreate && create && (
          <Button
            variant="primary"
            size="mobile"
            onClick={create}
            className="md:h-[30px] md:w-auto md:px-3"
            icon={<IconPlus size="button" />}
          >
            <span className="max-md:sr-only">{createLabel}</span>
          </Button>
        )}
      </div>
    </div>
  );
};

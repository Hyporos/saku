import { cn, FIELD_EDGE } from "../../../lib/utils";
import DatePicker from "../../../components/DatePicker";
import { RowActions } from "./RowActions";
import { useBusy } from "../../../hooks/useBusy";
import type { LiveScore } from "../types";

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

interface ScoreDraft {
  origDate: string;
  dateValue: string;
  scoreValue: string;
}

interface ScoreEditCellsProps {
  character: string;
  date: string;
  score: number;
  // The row's draft while it is being edited, null otherwise
  draft: ScoreDraft | null;
  onDraftChange: (patch: Partial<Pick<ScoreDraft, "dateValue" | "scoreValue">>) => void;
  onEdit: () => void;
  onSave: () => unknown;
  onCancel: () => void;
  onDelete: () => void;
  liveScores: LiveScore[];
  // Vertical padding of the row's cells, so the cells match the table they sit in
  cellPadding: string;
  dateClassName?: string;
}

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

// The date, score and actions cells of a score row, with its inline edit; used by the Scores tab and character detail
export const ScoreEditCells = ({
  character,
  date,
  score,
  draft,
  onDraftChange,
  onEdit,
  onSave,
  onCancel,
  onDelete,
  liveScores,
  cellPadding,
  dateClassName,
}: ScoreEditCellsProps) => {
  const [saving, runSave] = useBusy();
  const save = () => runSave(onSave);
  const dateTaken =
    !!draft?.dateValue &&
    draft.dateValue !== draft.origDate &&
    liveScores.some((s) => s.character === character && s.date === draft.dateValue);
  // A week that already has this character's score is refused, as in the drawer
  const canConfirm =
    !!draft &&
    !dateTaken &&
    !!draft.dateValue.trim() &&
    !!draft.scoreValue.trim() &&
    (Number(draft.scoreValue) !== score || draft.dateValue !== date);

  return (
    <>
      <td className={cn("px-4 md:px-6 text-sm", cellPadding)} onClick={(e) => e.stopPropagation()}>
        {draft ? (
          <div className="flex flex-col gap-1">
            <DatePicker
              subtle compact wednesdayOnly
              invalid={dateTaken}
              value={draft.dateValue}
              onChange={(v) => onDraftChange({ dateValue: v })}
            />
            {dateTaken && (
              <p className="text-danger-text text-xs">A score for this character on this date already exists.</p>
            )}
          </div>
        ) : (
          <span className={dateClassName}>{date}</span>
        )}
      </td>
      <td className={cn("px-4 md:px-6 text-sm", cellPadding)} onClick={(e) => e.stopPropagation()}>
        {draft ? (
          <input
            type="number"
            aria-label="Score"
            value={draft.scoreValue}
            onChange={(e) => onDraftChange({ scoreValue: e.target.value })}
            onKeyDown={(e) => {
              if (e.key === "Enter" && canConfirm) save();
              if (e.key === "Escape") onCancel();
            }}
            className={cn("w-[74px] bg-background rounded-control px-2 py-1 text-sm text-white transition-colors [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none", FIELD_EDGE)}
            autoFocus
          />
        ) : (
          <span className={cn(score === 0 && "text-danger-text")}>
            {score.toLocaleString()}
          </span>
        )}
      </td>
      <RowActions
        className={cellPadding}
        onEdit={onEdit}
        onDelete={onDelete}
        editing={draft ? { onSave: save, onCancel, canSave: canConfirm, saving, saveLabel: "score" } : undefined}
      />
    </>
  );
};

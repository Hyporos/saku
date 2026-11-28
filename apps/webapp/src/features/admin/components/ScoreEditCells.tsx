import { FaCheck, FaEdit, FaTimes, FaTrash } from "react-icons/fa";
import { cn, FIELD_EDGE } from "../../../lib/utils";
import DatePicker from "../../../components/DatePicker";
import { Button } from "../../../components/Button";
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
  onSave: () => void;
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
  const canConfirm =
    !!draft &&
    !!draft.dateValue.trim() &&
    !!draft.scoreValue.trim() &&
    (Number(draft.scoreValue) !== score || draft.dateValue !== date);
  const dateTaken =
    !!draft?.dateValue &&
    draft.dateValue !== draft.origDate &&
    liveScores.some((s) => s.character === character && s.date === draft.dateValue);

  return (
    <>
      <td className={cn("px-6 text-sm", cellPadding)} onClick={(e) => e.stopPropagation()}>
        {draft ? (
          <div className="flex flex-col gap-1">
            <DatePicker
              subtle compact wednesdayOnly
              invalid={dateTaken}
              value={draft.dateValue}
              onChange={(v) => onDraftChange({ dateValue: v })}
            />
            {dateTaken && (
              <p className="text-danger-text text-xs">Warning — score exists for selected date</p>
            )}
          </div>
        ) : (
          <span className={dateClassName}>{date}</span>
        )}
      </td>
      <td className={cn("px-6 text-sm", cellPadding)} onClick={(e) => e.stopPropagation()}>
        {draft ? (
          <input
            type="number"
            aria-label="Score"
            value={draft.scoreValue}
            onChange={(e) => onDraftChange({ scoreValue: e.target.value })}
            onKeyDown={(e) => {
              if (e.key === "Enter") onSave();
              if (e.key === "Escape") onCancel();
            }}
            className={cn("w-[74px] bg-background rounded-lg px-2 py-1 text-sm text-white transition-colors [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none", FIELD_EDGE)}
            autoFocus
          />
        ) : (
          <span className={cn(score === 0 && "text-danger-text")}>
            {score.toLocaleString()}
          </span>
        )}
      </td>
      <td className={cn("px-6", cellPadding)} onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-end gap-4 [@media(pointer:coarse)]:gap-[30px]">
          {draft ? (
            <>
              <Button
                variant="inline"
                onClick={onSave}
                disabled={!canConfirm}
                title="Confirm"
                aria-label="Save score"
                className={cn(
                  canConfirm ? "text-success hover:text-white" : "text-success/35 cursor-default"
                )}
              >
                <FaCheck size={14} style={{ marginBottom: "2px" }} />
              </Button>
              <Button
                variant="inline"
                onClick={onCancel}
                title="Cancel"
                aria-label="Cancel edit"
                className="text-danger hover:text-white"
              >
                <FaTimes size={16} style={{ marginBottom: "2px" }} />
              </Button>
            </>
          ) : (
            <>
              <Button
                variant="inline"
                onClick={(e) => { e.stopPropagation(); onEdit(); }}
                title="Edit"
                aria-label="Edit"
                className="text-tertiary-icon hover:text-accent"
              >
                <FaEdit size={14} style={{ marginBottom: "2px" }} />
              </Button>
              <Button
                variant="inline"
                onClick={(e) => { e.stopPropagation(); onDelete(); }}
                title="Delete"
                aria-label="Delete"
                className="text-danger-icon hover:text-danger"
              >
                <FaTrash size={14} style={{ marginBottom: "2px" }} />
              </Button>
            </>
          )}
        </div>
      </td>
    </>
  );
};

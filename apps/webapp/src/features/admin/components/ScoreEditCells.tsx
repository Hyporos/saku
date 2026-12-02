import { cn, FIELD_EDGE } from "../../../lib/utils";
import DatePicker from "../../../components/DatePicker";
import { RowActionButtons, RowActions } from "./RowActions";
import { PhoneDot, PhoneLine, PhoneRow } from "./PhoneList";
import { formatWeek } from "../../../lib/culvertWeek";
import type { ReactNode } from "react";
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

// What a score row's edit knows: whether its new week is taken and whether it can be saved
const useScoreEdit = ({ character, date, score, draft, onSave, liveScores }: Pick<ScoreEditCellsProps, "character" | "date" | "score" | "draft" | "onSave" | "liveScores">) => {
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
  return { saving, save, dateTaken, canConfirm };
};

// The date and score fields of a row being edited
const DateField = ({ draft, dateTaken, onDraftChange }: { draft: ScoreDraft; dateTaken: boolean; onDraftChange: ScoreEditCellsProps["onDraftChange"] }) => (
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
);

const ScoreField = ({ draft, canConfirm, save, onCancel, onDraftChange }: { draft: ScoreDraft; canConfirm: boolean; save: () => unknown; onCancel: () => void; onDraftChange: ScoreEditCellsProps["onDraftChange"] }) => (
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
);

// The date, score and actions cells of a score row, with its inline edit; used by the Scores tab and character detail
export const ScoreEditCells = (props: ScoreEditCellsProps) => {
  const { date, score, draft, onDraftChange, onEdit, onCancel, onDelete, cellPadding, dateClassName } = props;
  const { saving, save, dateTaken, canConfirm } = useScoreEdit(props);

  return (
    <>
      <td className={cn("px-4 md:px-6 text-sm", cellPadding)} onClick={(e) => e.stopPropagation()}>
        {draft ? (
          <DateField draft={draft} dateTaken={dateTaken} onDraftChange={onDraftChange} />
        ) : (
          <span className={dateClassName}>{formatWeek(date)}</span>
        )}
      </td>
      <td className={cn("px-4 md:px-6 text-sm", cellPadding)} onClick={(e) => e.stopPropagation()}>
        {draft ? (
          <ScoreField draft={draft} canConfirm={canConfirm} save={save} onCancel={onCancel} onDraftChange={onDraftChange} />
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

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

interface ScorePhoneRowProps extends Omit<ScoreEditCellsProps, "cellPadding" | "dateClassName"> {
  /** The row's name line (the character, which opens its page). */
  title: ReactNode;
  lead?: ReactNode;
  ticked?: boolean;
}

// The same score row on a phone (decision 49): the character on top, the week and score under it, the
// buttons at the end; while it is edited, the date and score fields take the grey line's place
export const ScorePhoneRow = ({ title, lead, ticked, ...props }: ScorePhoneRowProps) => {
  const { date, score, draft, onDraftChange, onEdit, onCancel, onDelete } = props;
  const { saving, save, dateTaken, canConfirm } = useScoreEdit(props);
  return (
    <PhoneRow
      lead={lead}
      ticked={ticked}
      editing={!!draft}
      actions={
        <RowActionButtons
          onEdit={onEdit}
          onDelete={onDelete}
          editing={draft ? { onSave: save, onCancel, canSave: canConfirm, saving, saveLabel: "score" } : undefined}
        />
      }
    >
      {title}
      {draft ? (
        <div className="flex flex-wrap items-start gap-2" onClick={(e) => e.stopPropagation()}>
          <DateField draft={draft} dateTaken={dateTaken} onDraftChange={onDraftChange} />
          <ScoreField draft={draft} canConfirm={canConfirm} save={save} onCancel={onCancel} onDraftChange={onDraftChange} />
        </div>
      ) : (
        <PhoneLine>
          <span>{formatWeek(date)}</span>
          <PhoneDot />
          <span className={cn(score === 0 && "text-danger-text")}>{score.toLocaleString()}</span>
        </PhoneLine>
      )}
    </PhoneRow>
  );
};

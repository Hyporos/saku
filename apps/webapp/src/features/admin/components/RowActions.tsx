import { IconCheck, IconClose, IconEdit, IconTrash, IconUnlink } from "../../../components/icons";
import { cn } from "../../../lib/utils";
import { Button } from "../../../components/Button";

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

// The row of icon buttons at the end of a table row; a wider gap on touch screens
const ACTIONS_ROW = "flex items-center justify-end gap-4 [@media(pointer:coarse)]:gap-[30px]";

interface EditActionsProps {
  onSave: () => void;
  onCancel: () => void;
  canSave: boolean;
  saving?: boolean;
  /** What the tick saves, read out as "Save <thing>". */
  saveLabel: string;
  className?: string;
}

/** The tick and cross of a row or field being edited. */
export const EditActions = ({ onSave, onCancel, canSave, saving, saveLabel, className }: EditActionsProps) => (
  <div className={cn(ACTIONS_ROW, className)}>
    <Button
      variant="inline"
      onClick={onSave}
      disabled={!canSave}
      loading={saving}
      title="Confirm"
      aria-label={`Save ${saveLabel}`}
      icon={<IconCheck size="row" />}
      className="text-success hover:text-white focus-visible:ring-success/50"
    />
    <Button
      variant="inline"
      onClick={onCancel}
      title="Cancel"
      aria-label="Cancel edit"
      icon={<IconClose size="nav" />}
      className="text-danger hover:text-white focus-visible:ring-danger/50"
    />
  </div>
);

interface RowActionsProps {
  onEdit?: () => void;
  onDelete: () => void;
  /** A character row unlinks rather than deletes. */
  deleteKind?: "delete" | "unlink";
  /** While the row is being edited, its tick and cross take the place of Edit and Delete. */
  editing?: Omit<EditActionsProps, "className">;
  className?: string;
}

/** Renders as a <td> — must be placed inside a <tr> */
export const RowActions = ({ className, ...actions }: RowActionsProps) => (
  <td className={cn("px-4 md:px-6 py-4", className)} onClick={(e) => e.stopPropagation()}>
    <RowActionButtons {...actions} />
  </td>
);

/** The same buttons outside a table: at the end of a row on a phone. */
export const RowActionButtons = ({ onEdit, onDelete, deleteKind = "delete", editing, className }: RowActionsProps) => {
  const deleteLabel = deleteKind === "unlink" ? "Unlink" : "Delete";
  return (
    <div className={className}>
      {editing ? (
        <EditActions {...editing} />
      ) : (
        <div className={ACTIONS_ROW}>
          {onEdit && (
            <Button
              variant="inline"
              onClick={(e) => { e.stopPropagation(); onEdit(); }}
              title="Edit"
              aria-label="Edit"
              icon={<IconEdit size="row" />}
              className="text-tertiary-icon hover:text-accent focus-visible:ring-accent/50"
            />
          )}
          <Button
            variant="inline"
            onClick={(e) => { e.stopPropagation(); onDelete(); }}
            title={deleteLabel}
            aria-label={deleteLabel}
            icon={deleteKind === "unlink" ? <IconUnlink size="row" /> : <IconTrash size="row" />}
            className="text-danger-icon hover:text-danger focus-visible:ring-danger/50"
          />
        </div>
      )}
    </div>
  );
};

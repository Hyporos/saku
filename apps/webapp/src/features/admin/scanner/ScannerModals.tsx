import { FieldBox } from "../../../components/InvalidMark";
import { IconEdit, IconPlus, IconTrash } from "../../../components/icons";
import { useAdminData } from "../dataContext";
import AutocompleteInput from "../../../components/AutocompleteInput";
import Badge, { type BadgeVariant } from "../../../components/Badge";
import Divider from "../../../components/Divider";
import WarningModal from "../../../components/WarningModal";
import { Field } from "../components/Field";
import { inputCls } from "../constants";
import type { ScannerState } from "./useScanner";
import { cn } from "../../../lib/utils";
import { useHeld } from "../../../hooks/usePresence";

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

interface ScannerModalsProps {
  scanner: ScannerState;
}

// One group of names in the finalize warning: a coloured label and the names as badges
const NameGroup = ({ label, names, variant, tone }: { label: string; names: string[]; variant: BadgeVariant; tone: string }) => (
  <div className="flex flex-col gap-1.5">
    <p className={cn("text-xs uppercase tracking-wide font-medium", tone)}>{label} ({names.length})</p>
    <div className="flex flex-wrap gap-1.5">
      {names.map((name, i) => (
        <Badge key={i} variant={variant}>{name}</Badge>
      ))}
    </div>
  </div>
);

/** The scanner's dialogs: add exception, correct score, finalize with open issues, remove image. */
export const ScannerModals = ({ scanner }: ScannerModalsProps) => {
  const { liveCharacters } = useAdminData();
  const {
    images, removeImage, removeConfirmIdx, setRemoveConfirmIdx,
    exceptionModal, closeExceptionModal, exceptionCharInput, setExceptionCharInput, exceptionSaving, handleCreateException, exceptionError,
    correctModal, closeCorrectModal, correctInput, setCorrectInput, correcting, handleCorrect, correctError,
    finalizeWarnModal, setFinalizeWarnModal, finalizing, handleFinalize,
  } = scanner;

  const removing = removeConfirmIdx !== null && images[removeConfirmIdx] !== undefined ? removeConfirmIdx : null;
  // What each dialog showed, kept while it fades out
  const exception = useHeld(exceptionModal);
  const correct = useHeld(correctModal);
  const finalize = useHeld(finalizeWarnModal);
  const removingName = useHeld(removing !== null ? images[removing]?.file.name || `Image ${removing + 1}` : null);
  const groups = finalize
    ? [
        { label: "Not Found", names: finalize.notFound, variant: "red" as const, tone: "text-danger-text" },
        { label: "Score Anomalies", names: finalize.anomalies, variant: "warn" as const, tone: "text-warn" },
        { label: "Missing Scores", names: finalize.missing, variant: "yellow" as const, tone: "text-warn-yellow" },
      ].filter((g) => g.names.length > 0)
    : [];

  return (
    <>
    {/* Add Exception */}
    <WarningModal
      isOpen={!!exceptionModal}
      colorVariant="primary"
      icon={<IconPlus size="nav" className="text-accent" />}
      title="Add Exception"
      description="Create an exception for the misread character name"
      confirmLabel="Save"
      confirmDisabled={!exceptionCharInput.trim()}
      confirmLoading={exceptionSaving}
      onConfirm={handleCreateException}
      onCancel={closeExceptionModal}
    >
      <Field label="Exception (misread name)">
        <input type="text" value={exception?.exception ?? ""} readOnly disabled className={inputCls} />
      </Field>
      <Field label="Character (correct name)">
        <AutocompleteInput
          value={exceptionCharInput}
          onChange={(v) => setExceptionCharInput(v)}
          suggestions={liveCharacters.map((c) => c.name)}
          onKeyDown={(e) => e.key === "Enter" && handleCreateException()}
          autoFocus
          placeholder="e.g. Dánnis"
          inputClassName={inputCls}
          invalid={!!exceptionError}
        />
        {exceptionError && <p className="text-xs text-danger-text">{exceptionError}</p>}
      </Field>
    </WarningModal>

    {/* Correct score */}
    <WarningModal
      isOpen={!!correctModal}
      colorVariant="primary"
      icon={<IconEdit size="nav" className="text-accent" />}
      title="Correct Score"
      description="Correct misread score for the character"
      confirmLabel="Save"
      confirmDisabled={correctInput === ""}
      confirmLoading={correcting}
      onConfirm={handleCorrect}
      onCancel={closeCorrectModal}
    >
      <Field label="Character">
        <input type="text" value={correct?.name ?? ""} readOnly disabled className={inputCls} />
      </Field>
      <Field label="New Score">
        <FieldBox invalid={!!correctError}>
        <input
          type="number"
          min={0}
          value={correctInput}
          onChange={(e) => setCorrectInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleCorrect()}
          data-autofocus
          aria-invalid={!!correctError || undefined}
          className={cn(inputCls, "appearance-none [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none")}
        />
        </FieldBox>
        {correctError && <p className="text-xs text-danger-text">{correctError}</p>}
      </Field>
    </WarningModal>

    {/* Finalize with open issues */}
    <WarningModal
      isOpen={!!finalizeWarnModal}
      colorVariant="primary"
      title="Unresolved Issues"
      description="Some issues need attention. Finalize anyway?"
      confirmLabel="Finalize Anyway"
      confirmLoading={finalizing}
      onConfirm={() => { setFinalizeWarnModal(null); handleFinalize(); }}
      onCancel={() => setFinalizeWarnModal(null)}
    >
      {groups.length > 0 && (
        <div className="max-h-[40vh] overflow-y-auto flex flex-col">
          {groups.map((g, i) => (
            <div key={g.label}>
              {i > 0 && <Divider className="my-4" />}
              <NameGroup {...g} />
            </div>
          ))}
        </div>
      )}
    </WarningModal>

    {/* Remove image */}
    <WarningModal
      isOpen={removing !== null}
      colorVariant="red"
      icon={<IconTrash size="nav" className="text-danger" />}
      title={
        <>
          Remove Image?
          <span className="block text-xs text-tertiary-heading mt-1 break-all">
            {removingName}
          </span>
        </>
      }
      description="This image will be removed from the upload queue."
      confirmLabel="Remove"
      onConfirm={() => { if (removing !== null) removeImage(removing); setRemoveConfirmIdx(null); }}
      onCancel={() => setRemoveConfirmIdx(null)}
    />
    </>
  );
};

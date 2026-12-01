import { useEffect, useState } from "react";
import { FaUnlink } from "react-icons/fa";
import Checkbox from "../../../components/Checkbox";
import WarningModal from "../../../components/WarningModal";
import { ARCHIVE_DAYS } from "../constants";
import { useAdminContext } from "../context";
import type { CharDetail } from "../types";

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

interface UnlinkModalProps {
  // "single" unlinks the one character the modal was opened for; "batch" the selected rows
  mode: "single" | "batch";
}

export const UnlinkModal = ({ mode }: UnlinkModalProps) => {
  const {
    unlinkModal,
    closeUnlinkModal,
    unlinkDeleteSource,
    setUnlinkDeleteSource,
    unlinkCharacter,
    batchUnlinkModal,
    closeBatchUnlinkModal,
    batchUnlinkDeleteSource,
    setBatchUnlinkDeleteSource,
    confirmBatchUnlink,
    selUserDetailChars,
    selChars,
  } = useAdminContext();

  const batch = mode === "batch";
  const isOpen = batch ? batchUnlinkModal.isOpen : unlinkModal.isOpen;
  const deleteSource = batch ? batchUnlinkDeleteSource : unlinkDeleteSource;
  const setDeleteSource = batch ? setBatchUnlinkDeleteSource : setUnlinkDeleteSource;

  // Latch char so title stays populated during the exit animation
  const [char, setChar] = useState<CharDetail | null>(unlinkModal.char);
  useEffect(() => {
    if (unlinkModal.char) setChar(unlinkModal.char);
  }, [unlinkModal.char]);

  // Reset checkbox each time the modal opens
  useEffect(() => {
    if (isOpen) setDeleteSource(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  const count = batchUnlinkModal.target === "user-detail" ? selUserDetailChars.size : selChars.size;
  const subject = batch
    ? `${count} character${count !== 1 ? "s" : ""}`
    : char?.name;

  return (
    <WarningModal
      isOpen={isOpen}
      colorVariant="red"
      icon={<FaUnlink size={16} className="text-danger" />}
      title={subject ? <span>Unlink <span className="text-danger-text">{subject}</span>?</span> : "Unlink?"}
      description={
        batch
          ? `This unlinks the selected characters. Each one, scores included, is kept under Archived and can be restored there for ${ARCHIVE_DAYS} days.`
          : `This unlinks the character. It is kept under Archived, scores included, and can be restored there for ${ARCHIVE_DAYS} days.`
      }
      variant="sensitive"
      confirmWord="unlink"
      confirmLabel="Unlink"
      onConfirm={batch ? confirmBatchUnlink : unlinkCharacter}
      onCancel={batch ? closeBatchUnlinkModal : closeUnlinkModal}
    >
      <label className="flex items-center gap-3 cursor-pointer select-none">
        <Checkbox
          checked={deleteSource}
          onChange={() => setDeleteSource((v) => !v)}
        />
        <span className="text-sm text-tertiary">Also delete the source user from database</span>
      </label>
    </WarningModal>
  );
};

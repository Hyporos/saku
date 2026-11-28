import { useRef } from "react";
import { FaDownload } from "react-icons/fa";
import { useAdminData } from "../dataContext";
import AutocompleteInput from "../../../components/AutocompleteInput";
import Divider from "../../../components/Divider";
import DialogPanel from "../../../components/DialogPanel";
import { Button } from "../../../components/Button";
import type { ScannerState } from "./useScanner";

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

interface ScannerModalsProps {
  scanner: ScannerState;
}

/** The scanner's dialogs: add exception, correct score, finalize with open issues, remove image. */
export const ScannerModals = ({ scanner }: ScannerModalsProps) => {
  const { liveCharacters } = useAdminData();
  const {
    images, removeImage, removeConfirmIdx, setRemoveConfirmIdx,
    exceptionModal, closeExceptionModal, exceptionCharInput, setExceptionCharInput, exceptionSaving, handleCreateException,
    correctModal, closeCorrectModal, correctInput, setCorrectInput, correcting, handleCorrect,
    finalizeWarnModal, setFinalizeWarnModal, finalizing, handleFinalize,
  } = scanner;
  // Whether the last mousedown started on the backdrop itself, so a drag that ends outside doesn't close
  const backdropDownRef = useRef(false);

  return (
    <>
    {/* Add Exception modal */}
    {exceptionModal && (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm"
        onMouseDown={(e) => { if (e.target === e.currentTarget) backdropDownRef.current = true; }}
        onClick={(e) => { if (e.target !== e.currentTarget || !backdropDownRef.current) return; backdropDownRef.current = false; closeExceptionModal(); }}
      >
        <DialogPanel
          onClose={closeExceptionModal}
          className="bg-panel border border-tertiary/[10%] rounded-xl p-6 w-[340px] space-y-4 shadow-2xl"
          onMouseDown={(e) => { backdropDownRef.current = false; e.stopPropagation(); }}
          onClick={(e) => e.stopPropagation()}
        >
          <div>
            <h3 className="text-base font-medium text-white">Add Exception</h3>
            <p className="text-xs text-tertiary/60 mt-0.5">Create an exception for the misread character name</p>
          </div>
          <div>
            <label className="text-xs text-tertiary/60 mb-1.5 block uppercase tracking-wide">Exception (misread name)</label>
            <input
              type="text"
              value={exceptionModal.exception}
              readOnly
              className="w-full bg-background border border-tertiary/20 rounded-lg px-3 py-2 text-sm text-white/60 focus:outline-none cursor-default"
            />
          </div>
          <div>
            <label className="text-xs text-tertiary/60 mb-1.5 block uppercase tracking-wide">Character (correct name)</label>
            <AutocompleteInput
              value={exceptionCharInput}
              onChange={(v) => setExceptionCharInput(v)}
              suggestions={liveCharacters.map((c) => c.name)}
              onKeyDown={(e) => e.key === "Enter" && handleCreateException()}
              autoFocus
              placeholder="e.g. Dánnis"
              inputClassName="w-full bg-background border border-tertiary/20 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-accent/40"
            />
          </div>
          <div className="flex gap-2">
            <Button
              variant="primary"
              loading={exceptionSaving}
              disabled={!exceptionCharInput.trim()}
              onClick={handleCreateException}
              className="flex-1 h-auto py-2"
            >
              {exceptionSaving ? "Saving..." : "Save"}
            </Button>
            <Button
              variant="secondary"
              onClick={closeExceptionModal}
              className="flex-1 h-auto py-2"
            >
              Cancel
            </Button>
          </div>
        </DialogPanel>
      </div>
    )}

    {/* Correct score modal */}
    {correctModal && (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm"
        onMouseDown={(e) => { if (e.target === e.currentTarget) backdropDownRef.current = true; }}
        onClick={(e) => { if (e.target !== e.currentTarget || !backdropDownRef.current) return; backdropDownRef.current = false; closeCorrectModal(); }}
      >
        <DialogPanel
          onClose={closeCorrectModal}
          className="bg-panel border border-tertiary/[10%] rounded-xl p-6 w-[340px] space-y-4 shadow-2xl"
          onMouseDown={(e) => { backdropDownRef.current = false; e.stopPropagation(); }}
          onClick={(e) => e.stopPropagation()}
        >
          <div>
            <h3 className="text-base font-medium text-white">Correct Score</h3>
            <p className="text-xs text-tertiary/60 mt-0.5">Correct misread score for the character</p>
          </div>
          <div>
            <label className="text-xs text-tertiary/60 mb-1.5 block uppercase tracking-wide">Character</label>
            <input
              type="text"
              value={correctModal.name}
              readOnly
              className="w-full bg-background border border-tertiary/20 rounded-lg px-3 py-2 text-sm text-white/60 focus:outline-none cursor-default"
            />
          </div>
          <div>
            <label className="text-xs text-tertiary/60 mb-1.5 block uppercase tracking-wide">New Score</label>
            <input
              type="number"
              min={0}
              value={correctInput}
              onChange={(e) => setCorrectInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleCorrect()}
              autoFocus
              className="w-full bg-background border border-tertiary/20 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-accent/40 appearance-none [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
            />
          </div>
          <div className="flex gap-2">
            <Button
              variant="primary"
              loading={correcting}
              disabled={correctInput === ""}
              onClick={handleCorrect}
              className="flex-1 h-auto py-2"
            >
              {correcting ? "Saving..." : "Save"}
            </Button>
            <Button
              variant="secondary"
              onClick={closeCorrectModal}
              className="flex-1 h-auto py-2"
            >
              Cancel
            </Button>
          </div>
        </DialogPanel>
      </div>
    )}

    {/* Finalize Warning Modal */}
    {finalizeWarnModal && (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm"
        onMouseDown={(e) => { if (e.target === e.currentTarget) backdropDownRef.current = true; }}
        onClick={(e) => { if (e.target !== e.currentTarget || !backdropDownRef.current) return; backdropDownRef.current = false; setFinalizeWarnModal(null); }}
      >
        <DialogPanel
          onClose={() => setFinalizeWarnModal(null)}
          className="bg-panel border border-tertiary/[10%] rounded-xl w-[380px] shadow-2xl flex flex-col max-h-[70vh]"
          onMouseDown={(e) => { backdropDownRef.current = false; e.stopPropagation(); }}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="p-5 pb-3 border-b border-tertiary/[8%]">
            <h3 className="text-base font-medium text-white">Unresolved Issues</h3>
            <p className="text-xs text-tertiary/60 mt-0.5">Some issues need attention. Finalize anyway?</p>
          </div>
          {/* Scrollable sections */}
          <div className="flex-1 overflow-y-auto px-5 py-3">
            {finalizeWarnModal.notFound.length > 0 && (
              <div className="py-1">
                <p className="text-[10px] text-danger-light uppercase tracking-wider font-medium mb-1.5">Not Found ({finalizeWarnModal.notFound.length})</p>
                <div className="flex flex-wrap gap-1.5">
                  {finalizeWarnModal.notFound.map((name, i) => (
                    <span key={i} className="bg-red-900/20 text-danger-light border border-red-800/20 rounded-md px-2 py-0.5 text-xs">{name}</span>
                  ))}
                </div>
              </div>
            )}
            {finalizeWarnModal.notFound.length > 0 && finalizeWarnModal.anomalies.length > 0 && <Divider className="my-4" />}
            {finalizeWarnModal.anomalies.length > 0 && (
              <div className="py-1">
                <p className="text-[10px] text-warn uppercase tracking-wider font-medium mb-1.5">Score Anomalies ({finalizeWarnModal.anomalies.length})</p>
                <div className="flex flex-wrap gap-1.5">
                  {finalizeWarnModal.anomalies.map((name, i) => (
                    <span key={i} className="bg-orange-900/20 text-warn border border-orange-800/20 rounded-md px-2 py-0.5 text-xs">{name}</span>
                  ))}
                </div>
              </div>
            )}
            {(finalizeWarnModal.notFound.length > 0 || finalizeWarnModal.anomalies.length > 0) && finalizeWarnModal.missing.length > 0 && <Divider className="my-4" />}
            {finalizeWarnModal.missing.length > 0 && (
              <div className="py-1">
                <p className="text-[10px] text-warn-yellow uppercase tracking-wider font-medium mb-1.5">Missing Scores ({finalizeWarnModal.missing.length})</p>
                <div className="flex flex-wrap gap-1.5">
                  {finalizeWarnModal.missing.map((name, i) => (
                    <span key={i} className="bg-yellow-900/20 text-warn-yellow border border-yellow-800/20 rounded-md px-2 py-0.5 text-xs">{name}</span>
                  ))}
                </div>
              </div>
            )}
          </div>
          {/* Buttons */}
          <div className="flex gap-2 p-5 pt-3 border-t border-tertiary/[8%]">
            <Button
              variant="success"
              loading={finalizing}
              disabled={finalizing}
              icon={<FaDownload size={10} />}
              onClick={() => { setFinalizeWarnModal(null); handleFinalize(); }}
              className="flex-1 h-auto py-2"
            >
              Finalize Anyway
            </Button>
            <Button
              variant="secondary"
              onClick={() => setFinalizeWarnModal(null)}
              className="flex-1 h-auto py-2"
            >
              Cancel
            </Button>
          </div>
        </DialogPanel>
      </div>
    )}

    {/* Remove image confirmation modal */}
    {removeConfirmIdx !== null && images[removeConfirmIdx] !== undefined && (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm"
        onClick={() => setRemoveConfirmIdx(null)}
      >
        <DialogPanel
          onClose={() => setRemoveConfirmIdx(null)}
          className="bg-panel border border-tertiary/[10%] rounded-xl p-6 w-80 space-y-4 shadow-2xl"
          onClick={(e) => e.stopPropagation()}
        >
          <div>
            <h3 className="text-base font-medium text-white">Remove Image?</h3>
            <p className="text-xs text-tertiary/60 mt-1 break-all">
              {images[removeConfirmIdx]?.file.name || `Image ${removeConfirmIdx + 1}`}
            </p>
          </div>
          <p className="text-sm text-tertiary/70">This image will be removed from the upload queue.</p>
          <div className="flex gap-2 justify-end">
            <Button
              variant="tertiary"
              size="sm"
              onClick={() => setRemoveConfirmIdx(null)}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              size="sm"
              onClick={() => { removeImage(removeConfirmIdx!); setRemoveConfirmIdx(null); }}
            >
              Remove
            </Button>
          </div>
        </DialogPanel>
      </div>
    )}
    </>
  );
};

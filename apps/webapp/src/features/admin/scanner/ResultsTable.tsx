import { FaCheck, FaRedo } from "react-icons/fa";
import { cn } from "../../../lib/utils";
import { useAdminData } from "../dataContext";
import { SortableHead } from "../components/SortableHead";
import type { ScanTableSort } from "../types";
import type { ScannerState } from "./useScanner";

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

interface ResultsTableProps {
  scanner: ScannerState;
}

/** Matched scores, with the scanned images (and their retry buttons) under them. */
export const ResultsTable = ({ scanner }: ResultsTableProps) => {
  const { openCharDetail, liveCharacters } = useAdminData();
  const {
    images, failedImages, imageHasNotFound, rescanningSingle, viewingLastScan,
    tableSort, toggleTableSort, sortedSuccess, anomalyNames, rescanSingle, lightbox,
  } = scanner;

  return (
    <div className="flex-1 flex flex-col min-w-0 bg-panel rounded-xl border border-tertiary/[8%] overflow-hidden" style={{ height: "calc(525px + 3rem + 38px + 56px)" }}>

      {/* Fixed top: header + column headers */}
      <div className="flex flex-col px-4 pt-4 pb-0 flex-shrink-0">
        <h3 className="text-xs font-medium text-tertiary/60 uppercase tracking-wider mb-3">
          Matched Scores
        </h3>
        <div className="border-b border-tertiary/[6%] -mx-4">
          <table className="w-full text-sm table-fixed px-4">
            <SortableHead
              cols={[
                { label: "CHARACTER", field: "name", className: "text-tertiary px-4" },
                { label: "SCORE", field: "score", className: "text-center text-tertiary px-4 w-36" },
                { label: "STATUS", field: "status", className: "text-center text-tertiary px-4 pr-6 w-24" },
              ]}
              sort={tableSort}
              onSort={(f) => toggleTableSort(f as NonNullable<ScanTableSort>["field"])}
              trClassName="border-t-0"
              chevronClassName="text-accent group-hover:text-accent"
              actionsColumn={false}
            />
          </table>
        </div>
      </div>

      {/* Scrollable body */}
      <div className="flex-1 overflow-y-auto bg-panel min-h-0 [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-panel [&::-webkit-scrollbar-thumb]:bg-tertiary/20 [&::-webkit-scrollbar-thumb]:rounded-full">
        <table className="w-full text-sm table-fixed">
          <colgroup><col /><col className="w-36" /><col className="w-24" /></colgroup>
          <tbody>
            {sortedSuccess.map((entry, i) => (
              <tr key={i} className="border-t border-tertiary/[6%] hover:bg-background/40 transition-colors">
                <td className="px-4 py-3 text-sm">
                  <button
                    className="text-accent hover:text-white transition-colors text-left"
                    onClick={() => {
                      const c = liveCharacters.find((x) => x.name === entry.name);
                      if (c) openCharDetail(c);
                    }}
                  >
                    {entry.name}
                  </button>
                </td>
                <td className={cn("px-4 py-3 text-center text-sm tabular-nums", entry.score === 0 && !entry.isNaN ? "text-danger-light" : "text-white")}>
                  {isNaN(entry.score) ? "—" : entry.score.toLocaleString()}
                </td>
                <td className="px-4 pr-6 py-3 text-center">
                  {entry.isNaN ? (
                    <span className="text-xs text-warn">NaN</span>
                  ) : anomalyNames.has(entry.name) ? (
                    <span className="text-xs text-warn">Anomaly</span>
                  ) : entry.sandbag ? (
                    <span className="text-xs text-warn-yellow">Sandbag</span>
                  ) : entry.absent ? (
                    <span className="text-xs text-danger-light">Absent</span>
                  ) : entry.score === 0 ? (
                    <span className="text-xs text-tertiary/50">Zero</span>
                  ) : (
                    <FaCheck size={11} className="inline text-success" />
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Fixed bottom: scanned images section */}
      {images.length > 0 && !viewingLastScan && (
        <div className="border-t border-tertiary/[8%] p-3 flex-shrink-0">
          <p className="text-xs font-medium text-tertiary/60 uppercase tracking-wider mb-2">Scanned Images</p>
          <div className="flex gap-2 overflow-x-auto">
            {images.map((img, i) => {
              const isFailed = failedImages.some((f) => f.fingerprint === img.fingerprint);
              const hasNotFound = imageHasNotFound.has(img.fingerprint);
              const isRetrying = rescanningSingle.has(img.fingerprint);
              const needsRetry = isFailed || hasNotFound;
              return (
                <div key={i} className="relative group flex-shrink-0">
                  <img
                    src={img.preview}
                    alt={`Image ${i + 1}`}
                    onClick={() => !needsRetry && lightbox.openLightbox(i)}
                    className={cn(
                      "w-[55px] h-[55px] object-cover rounded-lg border-2 transition-colors",
                      isFailed
                        ? "border-danger-light ring-2 ring-danger-light/30 opacity-60 cursor-default"
                        : hasNotFound
                          ? "border-danger-light ring-2 ring-danger-light/20 opacity-70 cursor-default"
                          : "border-tertiary/20 cursor-zoom-in hover:border-accent/40"
                    )}
                  />
                  {needsRetry && (
                    <button
                      onClick={(e) => { e.stopPropagation(); rescanSingle(img); }}
                      disabled={isRetrying}
                      className="absolute inset-0 rounded-lg flex items-center justify-center bg-black/30 hover:bg-black/50 transition-colors"
                    >
                      {isRetrying
                        ? <div className="w-3.5 h-3.5 rounded-full border-2 border-danger-light border-t-transparent animate-spin" />
                        : <FaRedo size={11} className="text-danger-light" />}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

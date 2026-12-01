import { FaCheck, FaRedo, FaHistory } from "react-icons/fa";
import { cn } from "../../../lib/utils";
import { useAdminData } from "../dataContext";
import { SortableHead } from "../components/SortableHead";
import { EmptyState } from "../components/EmptyState";
import { rowClass } from "../components/rows";
import Spinner from "../../../components/Spinner";
import { SCANNER_PANEL } from "./layout";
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
    <div className={cn("flex-1 flex flex-col min-w-0 bg-panel rounded-panel overflow-hidden", SCANNER_PANEL)}>

      <h3 className="px-4 pt-4 pb-3 flex-shrink-0 text-xs font-medium text-tertiary-heading uppercase tracking-wide">
        Matched Scores
      </h3>

      {/* Scrolling body under a sticky head, as on the lists */}
      <div className="flex-1 overflow-y-auto min-h-0">
        {sortedSuccess.length === 0 ? (
          <EmptyState icon={<FaHistory size={24} />} message="No scores matched" className="py-12" />
        ) : (
        <table className="w-full text-sm table-fixed">
          <SortableHead
            theadClassName="sticky top-0 bg-panel z-sticky"
            actionsColumn={false}
            cols={[
              { label: "Character", field: "name" },
              { label: "Score",     field: "score",  className: "w-36" },
              { label: "Status",    field: "status", className: "w-28" },
            ]}
            sort={tableSort}
            onSort={(f) => toggleTableSort(f as NonNullable<ScanTableSort>["field"])}
          />
          <tbody>
            {sortedSuccess.map((entry, i) => (
              <tr key={i} className={rowClass()}>
                <td className="px-6 py-4 text-sm">
                  <button
                    className="text-accent hover:text-white transition-colors text-left rounded-sm focus:outline-none focus-visible:ring-1 focus-visible:ring-accent/50"
                    onClick={() => {
                      const c = liveCharacters.find((x) => x.name === entry.name);
                      if (c) openCharDetail(c);
                    }}
                  >
                    {entry.name}
                  </button>
                </td>
                <td className={cn("px-6 py-4 text-sm tabular-nums", entry.score === 0 && !entry.isNaN ? "text-danger-text" : "text-white")}>
                  {isNaN(entry.score) ? "—" : entry.score.toLocaleString()}
                </td>
                <td className="px-6 py-4">
                  {entry.isNaN ? (
                    <span className="text-xs text-warn">NaN</span>
                  ) : anomalyNames.has(entry.name) ? (
                    <span className="text-xs text-warn">Anomaly</span>
                  ) : entry.sandbag ? (
                    <span className="text-xs text-warn-yellow">Sandbag</span>
                  ) : entry.absent ? (
                    <span className="text-xs text-danger-text">Absent</span>
                  ) : entry.score === 0 ? (
                    <span className="text-xs text-tertiary/50">Zero</span>
                  ) : (
                    <FaCheck size={12} className="inline text-success" />
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        )}
      </div>

      {/* Fixed bottom: scanned images section */}
      {images.length > 0 && !viewingLastScan && (
        <div className="border-t border-tertiary/[6%] p-3 flex-shrink-0">
          <p className="text-xs font-medium text-tertiary-heading uppercase tracking-wide mb-2">Scanned Images</p>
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
                      "w-[55px] h-[55px] object-cover rounded-control border-2 transition-colors",
                      needsRetry
                        ? "border-danger-light ring-2 ring-danger-light/30 opacity-60 cursor-default"
                        : "border-tertiary/20 cursor-zoom-in hover:border-accent/40"
                    )}
                  />
                  {needsRetry && (
                    <button
                      onClick={(e) => { e.stopPropagation(); rescanSingle(img); }}
                      disabled={isRetrying}
                      aria-label="Rescan image"
                      className="absolute inset-0 rounded-control flex items-center justify-center bg-black/30 hover:bg-black/50 transition-colors focus:outline-none focus-visible:ring-1 focus-visible:ring-danger/50"
                    >
                      {isRetrying
                        ? <Spinner size={14} className="text-danger-light" />
                        : <FaRedo size={12} className="text-danger-light" />}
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

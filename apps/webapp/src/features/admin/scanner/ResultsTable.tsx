import { IconCheck, IconHistory, IconRetry } from "../../../components/icons";
import { cn } from "../../../lib/utils";
import { useAdminData } from "../dataContext";
import { SortableHead } from "../components/SortableHead";
import { EmptyState } from "../components/EmptyState";
import { rowClass } from "../components/rows";
import { PhoneDot, PhoneLine, PhoneList, PhoneListHead, PhoneRow, TABLE_ONLY } from "../components/PhoneList";
import Spinner from "../../../components/Spinner";
import { SCANNER_PANEL } from "./layout";
import type { ScanResultEntry, ScanTableSort } from "../types";
import type { ScannerState } from "./useScanner";

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

// The phone list's Sort select: the table's column heads
const SCAN_SORT = [
  { label: "Character", value: "name" },
  { label: "Score", value: "score" },
  { label: "Status", value: "status" },
];

interface ResultsTableProps {
  scanner: ScannerState;
}

/** Matched scores, with the scanned images (and their retry buttons) under them. */
export const ResultsTable = ({ scanner }: ResultsTableProps) => {
  const { openCharDetail, liveCharacters } = useAdminData();
  const {
    images, failedImages, imageHasNotFound, rescanningSingle, viewingLastScan,
    tableSort, toggleTableSort, setTableSort, sortedSuccess, anomalyNames, rescanSingle, lightbox,
  } = scanner;

  const openEntry = (entry: ScanResultEntry) => {
    const c = liveCharacters.find((x) => x.name === entry.name);
    if (c) openCharDetail(c);
  };

  // The status column: a word in its colour, or the green tick
  const status = (entry: ScanResultEntry) =>
    entry.isNaN ? (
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
      <IconCheck size="button" className="inline text-success" />
    );

  return (
    <div className={cn("md:flex-1 flex flex-col min-w-0 bg-panel rounded-panel overflow-hidden", SCANNER_PANEL)}>

      <h3 className="px-4 pt-4 pb-3 flex-shrink-0 text-xs font-medium text-tertiary-heading uppercase tracking-wide">
        Matched Scores
      </h3>

      {/* Scrolling body under a sticky head, as on the lists. A phone's page scrolls instead */}
      <div className="md:flex-1 md:overflow-y-auto md:min-h-0">
        {sortedSuccess.length === 0 ? (
          <EmptyState icon={<IconHistory size="state" />} message="No scores matched" className="py-12" />
        ) : (
        <>
        <table className={cn("w-full text-sm table-fixed", TABLE_ONLY)}>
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
                    onClick={() => openEntry(entry)}
                  >
                    {entry.name}
                  </button>
                </td>
                <td className={cn("px-6 py-4 text-sm tabular-nums", entry.score === 0 && !entry.isNaN ? "text-danger-text" : "text-white")}>
                  {isNaN(entry.score) ? "—" : entry.score.toLocaleString()}
                </td>
                <td className="px-6 py-4">{status(entry)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {/* A phone: two-line rows under a Sort select (decision 49) */}
        <PhoneList
          head={
            <PhoneListHead
              sortOptions={SCAN_SORT}
              sort={tableSort}
              onSort={(next) => setTableSort(next as NonNullable<ScanTableSort>)}
            />
          }
        >
          {sortedSuccess.map((entry, i) => (
            <PhoneRow key={i} onOpen={liveCharacters.some((c) => c.name === entry.name) ? () => openEntry(entry) : undefined}>
              <span className="text-sm text-accent truncate">{entry.name}</span>
              <PhoneLine>
                <span className={cn("tabular-nums", entry.score === 0 && !entry.isNaN && "text-danger-text")}>
                  {isNaN(entry.score) ? "—" : entry.score.toLocaleString()}
                </span>
                <PhoneDot />
                {status(entry)}
              </PhoneLine>
            </PhoneRow>
          ))}
        </PhoneList>
        </>
        )}
      </div>

      {/* Fixed bottom: scanned images section */}
      {images.length > 0 && !viewingLastScan && (
        <div className="border-t border-tertiary/[6%] p-3 flex-shrink-0">
          <p className="text-xs font-medium text-tertiary-heading uppercase tracking-wide mb-2">Scanned Images</p>
          {/* A computer scrolls the strip sideways; a phone wraps it, so the page never does */}
          <div className="flex flex-wrap md:flex-nowrap gap-2 md:overflow-x-auto">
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
                        : <IconRetry size="button" className="text-danger-light" />}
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

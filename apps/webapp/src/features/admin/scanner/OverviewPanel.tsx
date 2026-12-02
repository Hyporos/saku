import { IconClock, IconDownload } from "../../../components/icons";
import { cn } from "../../../lib/utils";
import { useAdminData } from "../dataContext";
import { Button } from "../../../components/Button";
import { IssueCards } from "./IssueCards";
import { SCANNER_PANEL } from "./layout";
import { scanWeekRange } from "./logic";
import type { ScanAggregate } from "../types";
import type { ScannerState } from "./useScanner";

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

const SummaryCard = ({ label, value, color, className }: { label: string; value: number; color: string; className?: string }) => (
  <div className={cn("bg-panel rounded-control border border-tertiary/[6%] p-4 text-center", className)}>
    <p className={cn("text-2xl font-semibold tabular-nums", color)}>{value}</p>
    <p className="text-xs text-tertiary/50 mt-1">{label}</p>
  </div>
);

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

interface OverviewPanelProps {
  scanner: ScannerState;
  results: ScanAggregate;
}

/** Right half of the results: counts, the issue cards and the finalize bar. */
export const OverviewPanel = ({ scanner, results }: OverviewPanelProps) => {
  const { liveCharacters, liveScores } = useAdminData();
  const { scanDuration, viewingLastScan, finalizing, rescanningSingle, setFinalizeWarnModal, handleFinalize } = scanner;

  const scoredThisWeek = new Set(liveScores.filter(s => s.date === results.week).map(s => s.character));
  const submittedCount = scoredThisWeek.size;
  const weekEnd = new Date(new Date(results.week).getTime() + 7 * 24 * 60 * 60 * 1000);
  const eligibleChars = liveCharacters.filter(c => !c.memberSince || new Date(c.memberSince) < weekEnd);

  return (
    <div className={cn("md:flex-1 flex flex-col min-w-0 bg-panel rounded-panel overflow-hidden", SCANNER_PANEL)}>

      {/* Fixed top: Scan Overview summary cards */}
      <div className="flex flex-col gap-3 p-4 pb-3 flex-shrink-0">
        <div className="flex items-center justify-between gap-3">
          {/* The week sits in the title (decision 51): the strip that repeated the counts is gone */}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 min-w-0">
            <h3 className="text-xs font-medium text-tertiary-heading uppercase tracking-wide flex-shrink-0">
              Scan Overview
            </h3>
            <span className="text-sm text-white/80 tabular-nums whitespace-nowrap">{scanWeekRange(results.week)}</span>
          </div>
          {scanDuration !== null && (
            <span className="flex items-center gap-1.5 text-xs text-tertiary/50 flex-shrink-0">
              <IconClock size="chevron" />
              {scanDuration.toFixed(2)}s
            </span>
          )}
        </div>
        {/* Two by two on a phone, one row on a computer */}
        <div className="grid grid-cols-2 md:flex gap-2.5">
          <SummaryCard label="Total Scanned" value={results.totalScanned} color="text-white" className="flex-1" />
          <SummaryCard label="Matched" value={results.totalSuccess} color="text-success" className="flex-1" />
          <SummaryCard label="Not Found" value={results.totalFailure} color="text-danger-text" className="flex-1" />
          <SummaryCard label="Zero Scores" value={results.zeroScores.length} color="text-warn-yellow" className="flex-1" />
        </div>
      </div>

      {/* Scrollable middle on a computer: anomaly / sandbag / not found cards. A phone's page scrolls instead */}
      <div className="md:flex-1 md:overflow-y-auto px-4 space-y-3 md:min-h-0 py-2">
        <IssueCards scanner={scanner} results={results} />
      </div>

      {/* Fixed bottom: actions bar */}
      <div className="border-t border-tertiary/[6%] px-4 py-3 flex items-center justify-between gap-3 flex-shrink-0">
        {viewingLastScan ? (
          <span className="text-xs text-tertiary/50">Saved scan, read only</span>
        ) : (
          <span className={cn(
            "text-xs",
            submittedCount >= eligibleChars.length ? "text-success" : "text-danger-text"
          )}>
            {submittedCount}
            <span className="opacity-50"> / </span>
            {eligibleChars.length} scores submitted
          </span>
        )}
        {!viewingLastScan && (
        <div className="flex items-center gap-1.5">
          <Button
            variant="primary"
            size="sm"
            icon={<IconDownload size="button" />}
            loading={finalizing}
            disabled={finalizing || rescanningSingle.size > 0}
            className="hit-area"
            onClick={() => {
              const unresolvedNotFound = results.notFound.map(nf => nf.name);
              const unresolvedAnomalies = results.anomalies.map(a => a.name);
              const missing = eligibleChars.filter(c => !scoredThisWeek.has(c.name)).map(c => c.name);
              if (unresolvedNotFound.length > 0 || unresolvedAnomalies.length > 0 || missing.length > 0) {
                setFinalizeWarnModal({ notFound: unresolvedNotFound, anomalies: unresolvedAnomalies, missing });
              } else {
                handleFinalize();
              }
            }}
          >
            Finalize
          </Button>
        </div>
        )}
      </div>
    </div>
  );
};

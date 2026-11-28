import { FaClock, FaDownload } from "react-icons/fa";
import { cn } from "../../../lib/utils";
import { useAdminData } from "../dataContext";
import { Button } from "../../../components/Button";
import { IssueCards } from "./IssueCards";
import type { ScanAggregate } from "../types";
import type { ScannerState } from "./useScanner";

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

const SummaryCard = ({ label, value, color, className }: { label: string; value: number; color: string; className?: string }) => (
  <div className={cn("bg-panel rounded-lg border border-tertiary/[6%] p-4 text-center", className)}>
    <p className={cn("text-2xl font-semibold tabular-nums", color)}>{value}</p>
    <p className="text-xs text-tertiary/50 mt-1">{label}</p>
  </div>
);

const StatChip = ({ label, value, color }: { label: string; value: number; color: string }) => (
  <div className="flex items-center gap-1.5">
    <span className={cn("text-sm font-medium tabular-nums", color)}>{value}</span>
    <span className="text-xs text-tertiary/40">{label}</span>
  </div>
);

/** The strip above the results: the week's dates and the headline counts. */
export const SummaryBar = ({ results }: { results: ScanAggregate }) => {
  const weekStart = new Date(results.week);
  const weekEnd = new Date(weekStart.getTime() + 7 * 24 * 60 * 60 * 1000);
  const fmt = (d: Date) => d.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
  return (
    <div className="bg-panel border border-tertiary/[8%] rounded-xl px-5 py-3 flex flex-wrap items-center gap-x-5 gap-y-2">
      <div className="flex items-center gap-2">
        <span className="text-xs text-tertiary/50 uppercase tracking-wide">Week</span>
        <span className="text-sm text-white/80 tabular-nums">{fmt(weekStart)} – {fmt(weekEnd)}</span>
      </div>
      <div className="h-3.5 w-px bg-tertiary/15" />
      <StatChip label="Scanned" value={results.totalScanned} color="text-white/70" />
      <StatChip label="Matched" value={results.totalSuccess} color="text-success" />
      <StatChip label="Not Found" value={results.totalFailure} color="text-danger-light" />
      <StatChip label="Zero Scores" value={results.zeroScores.length} color="text-warn-yellow" />
    </div>
  );
};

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
    <div className="flex-1 flex flex-col min-w-0 bg-panel rounded-xl border border-tertiary/[8%] overflow-hidden" style={{ height: "calc(525px + 3rem + 38px + 56px)" }}>

      {/* Fixed top: Scan Overview summary cards */}
      <div className="flex flex-col gap-3 p-4 pb-3 flex-shrink-0">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-medium text-tertiary/60 uppercase tracking-wider">
            Scan Overview
          </h3>
          {scanDuration !== null && (
            <span className="flex items-center gap-1.5 text-xs text-tertiary/40">
              <FaClock size={9} />
              {scanDuration.toFixed(2)}s
            </span>
          )}
        </div>
        <div className="flex gap-2.5">
          <SummaryCard label="Total Scanned" value={results.totalScanned} color="text-white" className="flex-1" />
          <SummaryCard label="Matched" value={results.totalSuccess} color="text-success" className="flex-1" />
          <SummaryCard label="Not Found" value={results.totalFailure} color="text-danger-light" className="flex-1" />
          <SummaryCard label="Zero Scores" value={results.zeroScores.length} color="text-warn-yellow" className="flex-1" />
        </div>
      </div>

      {/* Scrollable middle: anomaly / sandbag / not found cards */}
      <div className="flex-1 overflow-y-auto px-4 space-y-3 min-h-0 py-2">
        <IssueCards scanner={scanner} results={results} />
      </div>

      {/* Fixed bottom: actions bar */}
      <div className="border-t border-tertiary/[8%] px-4 py-3 flex items-center justify-between gap-3 flex-shrink-0">
        {viewingLastScan ? (
          <span className="text-xs text-tertiary/40">Saved scan — read only</span>
        ) : (
          <span className={cn(
            "text-xs",
            submittedCount >= eligibleChars.length ? "text-success" : "text-danger-light"
          )}>
            {submittedCount}
            <span className="opacity-50"> / </span>
            {eligibleChars.length} scores submitted
          </span>
        )}
        {!viewingLastScan && (
        <div className="flex items-center gap-1.5">
          <Button
            variant="success"
            size="sm"
            icon={<FaDownload size={10} />}
            loading={finalizing}
            disabled={finalizing || rescanningSingle.size > 0}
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

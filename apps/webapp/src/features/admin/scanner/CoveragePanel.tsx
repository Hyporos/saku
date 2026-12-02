import { Bar } from "../../../components/Skeleton";
import { cn } from "../../../lib/utils";
import { formatWeek } from "../../../lib/culvertWeek";
import { Button } from "../../../components/Button";
import { ErrorState } from "../components/EmptyState";
import type { CharDetail, LiveScore, SavedScan } from "../types";

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

interface CoveragePanelProps {
  liveCharacters: CharDetail[];
  liveScores: LiveScore[];
  selectedWeek: string;
  lastScan: SavedScan | null;
  onViewLastScan: () => void;
  /** The characters and scores it counts are still coming, or did not come. */
  loading: boolean;
  error: boolean;
  onRetry: () => void;
}

export const CoveragePanel = ({ liveCharacters, liveScores, selectedWeek, lastScan, onViewLastScan, loading, error, onRetry }: CoveragePanelProps) => {
  const weekDate = selectedWeek;
  const weekEnd = new Date(new Date(weekDate).getTime() + 7 * 24 * 60 * 60 * 1000);
  const eligibleChars = liveCharacters.filter(c => !c.memberSince || new Date(c.memberSince) < weekEnd);
  const scoredInWeek = new Set(liveScores.filter(s => s.date === weekDate).map(s => s.character));
  const missingCount = eligibleChars.filter(c => !scoredInWeek.has(c.name)).length;

  return (
    <div className="w-full md:w-60 flex-shrink-0 flex flex-col gap-3 md:h-full">
      <div className="bg-panel rounded-panel p-4 flex-1 flex flex-col">
        <p className="text-xs font-medium text-tertiary-heading uppercase tracking-wide mb-3">Week Summary</p>
        {/* What is already counted stays on screen through a refresh or a failed one */}
        {liveCharacters.length === 0 && loading ? (
          <div aria-busy>
            <span className="flex items-center h-4 mb-3"><Bar className="h-2 w-20" /></span>
            <div className="space-y-2">
              {[0, 1].map((i) => (
                <div key={i} className="flex items-center justify-between h-5">
                  <Bar className="h-2 w-14" />
                  <Bar className="h-2.5 w-6" />
                </div>
              ))}
              <Bar className="h-2.5 rounded-full" />
            </div>
          </div>
        ) : liveCharacters.length === 0 && error ? (
          <ErrorState message="Couldn't load this list." onRetry={onRetry} className="flex-1 py-6" />
        ) : (
        <>
        <p className="text-xs text-tertiary/50 mb-3 tabular-nums">{formatWeek(weekDate)}</p>
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs text-tertiary-heading">Eligible</span>
            <span className="text-sm font-medium text-white tabular-nums">{eligibleChars.length}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-xs text-tertiary-heading">Submitted</span>
            <span className={cn("text-sm font-medium tabular-nums", scoredInWeek.size >= eligibleChars.length ? "text-success" : "text-white")}>{scoredInWeek.size}</span>
          </div>
          {missingCount > 0 && (
            <div className="flex items-center justify-between">
              <span className="text-xs text-tertiary-heading">Missing</span>
              <span className="text-sm font-medium text-danger-text tabular-nums">{missingCount}</span>
            </div>
          )}
          <div className="h-2.5 rounded-full bg-tertiary/10 overflow-hidden">
            <div
              className="h-full w-full rounded-full bg-success/70 origin-left transition-transform duration-panel motion-reduce:transition-none"
              style={{ transform: `scaleX(${eligibleChars.length > 0 ? Math.min(1, scoredInWeek.size / eligibleChars.length) : 0})` }}
            />
          </div>
        </div>
        </>
        )}
      </div>

      {lastScan && (
        <div className="bg-panel rounded-panel p-4">
          <p className="text-xs font-medium text-tertiary-heading uppercase tracking-wide mb-3">Last Scan</p>
          <div className="space-y-1.5 mb-3">
            <div className="flex items-center justify-between">
              <span className="text-xs text-tertiary-heading">Week</span>
              <span className="text-xs text-white/70 tabular-nums">{formatWeek(lastScan.result.week)}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs text-tertiary-heading">Matched</span>
              <span className="text-xs text-success tabular-nums">{lastScan.result.totalSuccess}</span>
            </div>
            {lastScan.result.totalFailure > 0 && (
              <div className="flex items-center justify-between">
                <span className="text-xs text-tertiary-heading">Not Found</span>
                <span className="text-xs text-danger-text tabular-nums">{lastScan.result.totalFailure}</span>
              </div>
            )}
            {lastScan.duration !== null && (
              <div className="flex items-center justify-between">
                <span className="text-xs text-tertiary-heading">Duration</span>
                <span className="text-xs text-tertiary/50 tabular-nums">{lastScan.duration.toFixed(2)}s</span>
              </div>
            )}
          </div>
          <Button variant="secondary" size="sm" onClick={onViewLastScan} className="hit-area w-full">
            View Results
          </Button>
        </div>
      )}
    </div>
  );
};

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

interface DbWeekCoverageProps {
  liveCharacters: CharDetail[];
  liveScores: LiveScore[];
  week: string;
}

/** What the database holds for the scanned week, under the results. */
export const DbWeekCoverage = ({ liveCharacters, liveScores, week }: DbWeekCoverageProps) => {
  const weekEnd = new Date(new Date(week).getTime() + 7 * 24 * 60 * 60 * 1000);
  const eligibleChars = liveCharacters.filter(c => !c.memberSince || new Date(c.memberSince) < weekEnd);
  const dbWeekScores = liveScores
    .filter(s => s.date === week)
    .sort((a, b) => b.score - a.score);
  const missingFromDb = eligibleChars.filter(c => !dbWeekScores.some(s => s.character === c.name));
  return (
    <div className="bg-panel rounded-panel overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-4 py-2.5 border-b border-tertiary/[6%] bg-background/30">
        <div className="flex items-center gap-3">
          <h3 className="text-xs font-medium text-tertiary-heading uppercase tracking-wide">DB Week Coverage</h3>
          <span className={cn("text-xs tabular-nums", dbWeekScores.length >= eligibleChars.length ? "text-success" : "text-warn-yellow")}>
            {dbWeekScores.length} / {eligibleChars.length} submitted
          </span>
        </div>
        {missingFromDb.length > 0 && (
          <span className="text-xs text-tertiary/50">{missingFromDb.length} still missing. Continue scanning to fill gaps</span>
        )}
      </div>
      {/* On a phone the missing names sit under the scores instead of beside them */}
      <div className="flex flex-col md:flex-row md:max-h-44">
        <div className="flex-1 overflow-y-auto max-md:max-h-44">
          {dbWeekScores.length === 0 ? (
            <p className="px-4 py-3 text-xs text-tertiary/50">No scores submitted for this week yet</p>
          ) : (
            <table className="w-full text-sm table-fixed">
              <tbody>
                {dbWeekScores.map((s, i) => (
                  <tr key={i} className="border-t border-tertiary/[6%] hover:bg-background/40 transition-colors">
                    <td className="px-4 py-1.5 text-sm text-white/80">{s.character}</td>
                    <td className="px-4 py-1.5 text-sm text-tertiary-heading tabular-nums text-right">{s.score.toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
        {missingFromDb.length > 0 && (
          <div className="md:w-52 max-md:max-h-44 border-t md:border-t-0 md:border-l border-tertiary/[6%] overflow-y-auto flex-shrink-0">
            <p className="px-3 pt-2 pb-1 text-xs text-danger-text uppercase tracking-wide font-medium">Missing ({missingFromDb.length})</p>
            {missingFromDb.map((c, i) => (
              <p key={i} className="px-3 py-1 text-xs text-white/50">{c.name}</p>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

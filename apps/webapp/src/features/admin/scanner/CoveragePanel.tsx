import { cn } from "../../../lib/utils";
import type { CharDetail, LiveScore, SavedScan } from "../types";

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

interface CoveragePanelProps {
  liveCharacters: CharDetail[];
  liveScores: LiveScore[];
  selectedWeek: string;
  lastScan: SavedScan | null;
  onViewLastScan: () => void;
}

export const CoveragePanel = ({ liveCharacters, liveScores, selectedWeek, lastScan, onViewLastScan }: CoveragePanelProps) => {
  const weekDate = selectedWeek;
  const weekEnd = new Date(new Date(weekDate).getTime() + 7 * 24 * 60 * 60 * 1000);
  const eligibleChars = liveCharacters.filter(c => !c.memberSince || new Date(c.memberSince) < weekEnd);
  const scoredInWeek = new Set(liveScores.filter(s => s.date === weekDate).map(s => s.character));
  const missingCount = eligibleChars.filter(c => !scoredInWeek.has(c.name)).length;

  return (
    <div className="w-60 flex-shrink-0 flex flex-col gap-3 h-full">
      <div className="bg-panel border border-tertiary/[8%] rounded-xl p-4 flex-1">
        <p className="text-xs font-medium text-tertiary/60 uppercase tracking-wider mb-3">Week Summary</p>
        <p className="text-xs text-tertiary/40 mb-3 tabular-nums font-mono">{weekDate}</p>
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs text-tertiary/60">Eligible</span>
            <span className="text-sm font-medium text-white tabular-nums">{eligibleChars.length}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-xs text-tertiary/60">Submitted</span>
            <span className={cn("text-sm font-medium tabular-nums", scoredInWeek.size >= eligibleChars.length ? "text-success" : "text-white")}>{scoredInWeek.size}</span>
          </div>
          {missingCount > 0 && (
            <div className="flex items-center justify-between">
              <span className="text-xs text-tertiary/60">Missing</span>
              <span className="text-sm font-medium text-danger-light tabular-nums">{missingCount}</span>
            </div>
          )}
          <div className="h-2.5 rounded-full bg-tertiary/10 overflow-hidden">
            <div
              className="h-full rounded-full bg-success/70 transition-all duration-500"
              style={{ width: eligibleChars.length > 0 ? `${Math.min(100, (scoredInWeek.size / eligibleChars.length) * 100)}%` : "0%" }}
            />
          </div>
        </div>
      </div>

      {lastScan && (
        <div className="bg-panel border border-tertiary/[8%] rounded-xl p-4">
          <p className="text-xs font-medium text-tertiary/60 uppercase tracking-wider mb-3">Last Scan</p>
          <div className="space-y-1.5 mb-3">
            <div className="flex items-center justify-between">
              <span className="text-xs text-tertiary/60">Week</span>
              <span className="text-xs text-white/70 tabular-nums font-mono">{lastScan.result.week}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs text-tertiary/60">Matched</span>
              <span className="text-xs text-success tabular-nums">{lastScan.result.totalSuccess}</span>
            </div>
            {lastScan.result.totalFailure > 0 && (
              <div className="flex items-center justify-between">
                <span className="text-xs text-tertiary/60">Not Found</span>
                <span className="text-xs text-danger-light tabular-nums">{lastScan.result.totalFailure}</span>
              </div>
            )}
            {lastScan.duration !== null && (
              <div className="flex items-center justify-between">
                <span className="text-xs text-tertiary/60">Duration</span>
                <span className="text-xs text-tertiary/40 tabular-nums">{lastScan.duration.toFixed(2)}s</span>
              </div>
            )}
          </div>
          <button
            onClick={onViewLastScan}
            className="w-full text-xs text-accent hover:text-white border border-accent/30 hover:border-white/20 rounded-lg py-1.5 transition-colors"
          >
            View Results
          </button>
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
    <div className="bg-panel border border-tertiary/[8%] rounded-xl overflow-hidden">
      <div className="flex items-center justify-between px-4 py-2.5 border-b border-tertiary/[8%] bg-background/30">
        <div className="flex items-center gap-3">
          <h3 className="text-xs font-medium text-tertiary/60 uppercase tracking-wider">DB Week Coverage</h3>
          <span className={cn("text-xs tabular-nums", dbWeekScores.length >= eligibleChars.length ? "text-success" : "text-warn-yellow")}>
            {dbWeekScores.length} / {eligibleChars.length} submitted
          </span>
        </div>
        {missingFromDb.length > 0 && (
          <span className="text-xs text-tertiary/40">{missingFromDb.length} still missing — continue scanning to fill gaps</span>
        )}
      </div>
      <div className="flex max-h-44">
        <div className="flex-1 overflow-y-auto [&::-webkit-scrollbar]:w-1 [&::-webkit-scrollbar-track]:bg-panel [&::-webkit-scrollbar-thumb]:bg-tertiary/20 [&::-webkit-scrollbar-thumb]:rounded-full">
          {dbWeekScores.length === 0 ? (
            <p className="px-4 py-3 text-xs text-tertiary/40">No scores submitted for this week yet</p>
          ) : (
            <table className="w-full text-sm table-fixed">
              <tbody>
                {dbWeekScores.map((s, i) => (
                  <tr key={i} className="border-t border-tertiary/[6%] hover:bg-background/40 transition-colors">
                    <td className="px-4 py-1.5 text-sm text-white/80">{s.character}</td>
                    <td className="px-4 py-1.5 text-sm text-tertiary/60 tabular-nums text-right">{s.score.toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
        {missingFromDb.length > 0 && (
          <div className="w-52 border-l border-tertiary/[8%] overflow-y-auto flex-shrink-0 [&::-webkit-scrollbar]:w-1 [&::-webkit-scrollbar-track]:bg-panel [&::-webkit-scrollbar-thumb]:bg-tertiary/20 [&::-webkit-scrollbar-thumb]:rounded-full">
            <p className="px-3 pt-2 pb-1 text-[10px] text-danger-light uppercase tracking-wider font-medium">Missing ({missingFromDb.length})</p>
            {missingFromDb.map((c, i) => (
              <p key={i} className="px-3 py-1 text-xs text-white/50">{c.name}</p>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

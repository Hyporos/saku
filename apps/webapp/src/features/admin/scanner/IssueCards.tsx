import { FaCheck, FaExclamationTriangle } from "react-icons/fa";
import type { ScanAggregate } from "../types";
import type { ScannerState } from "./useScanner";

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

interface IssueCardsProps {
  scanner: ScannerState;
  results: ScanAggregate;
}

/** Everything in a scan that needs a look: anomalies, sandbags, learned mains, rows not saved, names not found. */
export const IssueCards = ({ scanner, results }: IssueCardsProps) => {
  const {
    extras, viewingLastScan, mainBusy, undoLearned, linkMain,
    setCorrectModal, setCorrectInput, setExceptionModal, setExceptionCharInput,
  } = scanner;

  return (
    <>
    {/* Score order anomalies */}
    {results.anomalies.length > 0 && (
      <div className="bg-orange-900/10 border border-orange-800/30 rounded-lg p-3">
        <div className="flex items-center gap-2 mb-2">
          <FaExclamationTriangle className="text-warn flex-shrink-0" size={11} />
          <span className="text-xs font-medium text-warn uppercase tracking-wider">
            Score Anomalies ({results.anomalies.length})
          </span>
        </div>
        <div className="space-y-1.5">
          {results.anomalies.map((a, i) => (
            <div key={i} className="flex items-center justify-between gap-3">
              <p className="text-xs text-warn/80 flex-1 min-w-0">
                <span className="text-white/80">{a.name}</span>
                {a.reason
                  ? <>: {a.score > 0 ? a.score.toLocaleString() : "0"} &mdash; {a.reason}</>
                  : <>: {a.score.toLocaleString()} &mdash; expected &le; {a.previousScore!.toLocaleString()}</>}
              </p>
              {!viewingLastScan && (
              <button
                onClick={() => { setCorrectModal({ name: a.name, week: results.week, currentScore: a.score }); setCorrectInput(""); }}
                className="flex-shrink-0 text-[10px] text-warn hover:text-white border border-warn/30 hover:border-white/20 rounded px-1.5 py-0.5 transition-colors"
              >
                Correct
              </button>
              )}
            </div>
          ))}
        </div>
      </div>
    )}

    {/* Sandbags */}
    {results.success.filter((e) => e.sandbag).length > 0 && (
      <div className="bg-yellow-900/10 border border-yellow-800/30 rounded-lg p-3">
        <div className="flex items-center gap-2 mb-2">
          <FaExclamationTriangle className="text-warn-yellow flex-shrink-0" size={11} />
          <span className="text-xs font-medium text-warn-yellow uppercase tracking-wider">
            Score Sandbags ({results.success.filter((e) => e.sandbag).length})
          </span>
        </div>
        <div className="space-y-1">
          {results.success.filter((e) => e.sandbag).map((e, i) => {
            const pct = e.personalBest && e.personalBest > 0
              ? Math.round((e.score / e.personalBest) * 100)
              : null;
            return (
              <p key={i} className="text-xs text-warn-yellow/80">
                <span className="text-white/80">{e.name}</span>
                {`: ${e.score.toLocaleString()}`}
                {pct !== null && (
                  <span className="text-warn-yellow/60"> ({pct}% of personal best)</span>
                )}
              </p>
            );
          })}
        </div>
      </div>
    )}

    {/* Learned main links */}
    {results.learned.length > 0 && (
      <div className="bg-blue-900/10 border border-blue-800/30 rounded-lg p-3">
        <div className="flex items-center gap-2 mb-2">
          <FaCheck className="text-[#7FA3C8] flex-shrink-0" size={11} />
          <span className="text-xs font-medium text-[#7FA3C8] uppercase tracking-wider">
            Learned Mains ({results.learned.length})
          </span>
        </div>
        <div className="space-y-1.5">
          {results.learned.map((l) => (
            <div key={l.id} className="flex items-center justify-between gap-3">
              <p className="text-xs text-[#7FA3C8]/80 flex-1 min-w-0">
                {l.replaces && <span className="text-warn-yellow">Main changed: </span>}
                <span className="text-white/80">{l.key}</span>
                {" → "}
                <span className="text-white/80">{l.name}</span>
                <span className="text-tertiary/40"> from {l.raw}{l.replaces ? `, was ${l.replaces.key}` : ""}</span>
              </p>
              {!viewingLastScan && (
              <button
                disabled={mainBusy.has(l.id)}
                onClick={() => undoLearned(l)}
                className="flex-shrink-0 text-[10px] text-[#7FA3C8] hover:text-white border border-[#7FA3C8]/30 hover:border-white/20 rounded px-1.5 py-0.5 transition-colors disabled:opacity-40"
              >
                Undo
              </button>
              )}
            </div>
          ))}
        </div>
      </div>
    )}

    {/* Two rows for one person: neither saved */}
    {extras.conflicts.length > 0 && (
      <div className="bg-red-900/10 border border-red-800/30 rounded-lg p-3">
        <div className="flex items-center gap-2 mb-2">
          <FaExclamationTriangle className="text-danger-light flex-shrink-0" size={11} />
          <span className="text-xs font-medium text-danger-light uppercase tracking-wider">
            Same Person Twice, Not Saved ({extras.conflicts.length})
          </span>
        </div>
        <div className="space-y-1">
          {extras.conflicts.map((c, i) => (
            <p key={i} className="text-xs text-danger-light/80">
              <span className="text-white/80">{c.characters.join(" / ")}</span>
              {": "}
              {c.rows.map((r) => `${r.raw} (${r.score.toLocaleString()})`).join(" and ")}
            </p>
          ))}
        </div>
      </div>
    )}

    {/* Score outside the character's range: not saved */}
    {extras.checks.length > 0 && (
      <div className="bg-orange-900/10 border border-orange-800/30 rounded-lg p-3">
        <div className="flex items-center gap-2 mb-2">
          <FaExclamationTriangle className="text-warn flex-shrink-0" size={11} />
          <span className="text-xs font-medium text-warn uppercase tracking-wider">
            Check, Not Saved ({extras.checks.length})
          </span>
        </div>
        <div className="space-y-1.5">
          {extras.checks.map((c, i) => (
            <div key={i} className="flex items-center justify-between gap-3">
              <p className="text-xs text-warn/80 flex-1 min-w-0">
                <span className="text-white/80">{c.raw}</span>
                {" → "}
                <span className="text-white/80">{c.name}</span>
                {c.reason === "high"
                  ? <>: {c.score.toLocaleString()} &mdash; far above their best of {c.best.toLocaleString()}</>
                  : <>: {c.score.toLocaleString()} &mdash; far below their average of {c.average.toLocaleString()}</>}
              </p>
              {!viewingLastScan && c.main && (
              <button
                disabled={mainBusy.has(`${c.main}:${c.name}`)}
                onClick={() => linkMain(c.main!, c.name, c.fingerprint)}
                className="flex-shrink-0 text-[10px] text-warn hover:text-white border border-warn/30 hover:border-white/20 rounded px-1.5 py-0.5 transition-colors disabled:opacity-40"
              >
                Link and Save
              </button>
              )}
            </div>
          ))}
        </div>
      </div>
    )}

    {/* Linked members with no row */}
    {extras.missing.length > 0 && (
      <div className="bg-red-900/10 border border-red-800/30 rounded-lg p-3">
        <div className="flex items-center gap-2 mb-2">
          <FaExclamationTriangle className="text-danger-light flex-shrink-0" size={11} />
          <span className="text-xs font-medium text-danger-light uppercase tracking-wider">
            No Row Found ({extras.missing.length})
          </span>
        </div>
        <div className="space-y-1.5 max-h-60 overflow-y-auto">
          {extras.missing.map((m) => (
            <div key={m.discordId} className="flex items-center justify-between gap-3">
              <p className="text-xs text-danger-light/80 flex-1 min-w-0">
                <span className="text-white/80">{m.characters.join(" / ")}</span>
                {m.suggestion && (
                  <span className="text-tertiary/50">
                    {" "}&mdash; maybe {m.suggestion.display} ({m.suggestion.score.toLocaleString()}, by {m.suggestion.by})
                  </span>
                )}
              </p>
              {!viewingLastScan && m.suggestion && (
              <button
                disabled={mainBusy.has(`${m.suggestion.main}:${m.suggestion.character}`)}
                onClick={() => linkMain(m.suggestion!.main, m.suggestion!.character, m.fingerprint)}
                className="flex-shrink-0 text-[10px] text-accent hover:text-white border border-accent/30 hover:border-white/20 rounded px-1.5 py-0.5 transition-colors disabled:opacity-40"
              >
                Link {m.suggestion.main} → {m.suggestion.character}
              </button>
              )}
            </div>
          ))}
        </div>
      </div>
    )}

    {/* Not found */}
    {results.notFound.length > 0 && (
      <div className="bg-red-900/10 border border-red-800/30 rounded-lg p-3">
        <div className="flex items-center gap-2 mb-2">
          <FaExclamationTriangle className="text-danger-light flex-shrink-0" size={11} />
          <span className="text-xs font-medium text-danger-light uppercase tracking-wider">
            Not Found ({results.notFound.length})
          </span>
        </div>
        <div className="space-y-1.5">
          {results.notFound.map((nf, i) => (
            <div key={i} className="flex items-center justify-between gap-3">
              <span className="text-xs text-white/80">
                {nf.name}
                {nf.previouslyScanned && (
                  <span className="ml-1.5 text-tertiary/40">(renamed or unlinked)</span>
                )}
                {nf.suggestions && (
                  <span className="ml-1.5 text-tertiary/40">(could be {nf.suggestions.join(", ")})</span>
                )}
              </span>
              {!viewingLastScan && (
              <button
                onClick={() => { setExceptionModal({ exception: nf.name }); setExceptionCharInput(""); }}
                className="flex-shrink-0 text-[10px] text-accent hover:text-white border border-accent/30 hover:border-white/20 rounded px-1.5 py-0.5 transition-colors"
              >
                Add Exception
              </button>
              )}
            </div>
          ))}
        </div>
      </div>
    )}

    {/* No-alerts empty state */}
    {results.anomalies.length === 0 && results.success.filter(e => e.sandbag).length === 0 && results.notFound.length === 0 && results.learned.length === 0 && extras.conflicts.length === 0 && extras.checks.length === 0 && extras.missing.length === 0 && (
      <div className="flex flex-col items-center justify-center flex-1 h-full gap-3 text-tertiary/40 py-8">
        <p className="text-sm mb-4">No issues — scanned successfully!</p>
      </div>
    )}
    </>
  );
};

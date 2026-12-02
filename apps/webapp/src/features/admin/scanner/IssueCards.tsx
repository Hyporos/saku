import { IconCheck, IconWarning } from "../../../components/icons";
import { Button } from "../../../components/Button";
import { EmptyState } from "../components/EmptyState";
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
      <div className="bg-warn/10 border border-warn/30 rounded-control p-3">
        <div className="flex items-center gap-2 mb-2">
          <IconWarning className="text-warn flex-shrink-0" size="button" />
          <span className="text-xs font-medium text-warn uppercase tracking-wide">
            Score Anomalies ({results.anomalies.length})
          </span>
        </div>
        <div className="space-y-1.5">
          {results.anomalies.map((a, i) => (
            <div key={i} className="flex max-md:flex-wrap items-center justify-between gap-x-3 gap-y-2">
              <p className="text-xs text-warn/80 flex-1 max-md:basis-40 min-w-0">
                <span className="text-white/80">{a.name}</span>
                {a.reason
                  ? <>: {a.score > 0 ? a.score.toLocaleString() : "0"}, {a.reason}</>
                  : <>: {a.score.toLocaleString()}, expected &le; {a.previousScore!.toLocaleString()}</>}
              </p>
              {!viewingLastScan && (
              <Button
                size="sm"
                variant="warn"
                onClick={() => { setCorrectModal({ name: a.name, week: results.week, currentScore: a.score }); setCorrectInput(""); }}
                className="hit-area flex-shrink-0 max-md:ml-auto"
              >
                Correct
              </Button>
              )}
            </div>
          ))}
        </div>
      </div>
    )}

    {/* Sandbags */}
    {results.success.filter((e) => e.sandbag).length > 0 && (
      <div className="bg-warn-yellow/10 border border-warn-yellow/30 rounded-control p-3">
        <div className="flex items-center gap-2 mb-2">
          <IconWarning className="text-warn-yellow flex-shrink-0" size="button" />
          <span className="text-xs font-medium text-warn-yellow uppercase tracking-wide">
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
      <div className="bg-info/10 border border-info/30 rounded-control p-3">
        <div className="flex items-center gap-2 mb-2">
          <IconCheck className="text-info flex-shrink-0" size="button" />
          <span className="text-xs font-medium text-info uppercase tracking-wide">
            Learned Mains ({results.learned.length})
          </span>
        </div>
        <div className="space-y-1.5">
          {results.learned.map((l) => (
            <div key={l.id} className="flex max-md:flex-wrap items-center justify-between gap-x-3 gap-y-2">
              <p className="text-xs text-info/80 flex-1 max-md:basis-40 min-w-0">
                {l.replaces && <span className="text-warn-yellow">Main changed: </span>}
                <span className="text-white/80">{l.key}</span>
                {" → "}
                <span className="text-white/80">{l.name}</span>
                <span className="text-tertiary/50"> from {l.raw}{l.replaces ? `, was ${l.replaces.key}` : ""}</span>
              </p>
              {!viewingLastScan && (
              <Button
                size="sm"
                variant="info"
                loading={mainBusy.has(l.id)}
                onClick={() => undoLearned(l)}
                className="hit-area flex-shrink-0 max-md:ml-auto"
              >
                Undo
              </Button>
              )}
            </div>
          ))}
        </div>
      </div>
    )}

    {/* Two rows for one person: neither saved */}
    {extras.conflicts.length > 0 && (
      <div className="bg-danger/10 border border-danger/30 rounded-control p-3">
        <div className="flex items-center gap-2 mb-2">
          <IconWarning className="text-danger-light flex-shrink-0" size="button" />
          <span className="text-xs font-medium text-danger-text uppercase tracking-wide">
            Same Person Twice, Not Saved ({extras.conflicts.length})
          </span>
        </div>
        <div className="space-y-1">
          {extras.conflicts.map((c, i) => (
            <p key={i} className="text-xs text-danger-text">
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
      <div className="bg-warn/10 border border-warn/30 rounded-control p-3">
        <div className="flex items-center gap-2 mb-2">
          <IconWarning className="text-warn flex-shrink-0" size="button" />
          <span className="text-xs font-medium text-warn uppercase tracking-wide">
            Check, Not Saved ({extras.checks.length})
          </span>
        </div>
        <div className="space-y-1.5">
          {extras.checks.map((c, i) => (
            <div key={i} className="flex max-md:flex-wrap items-center justify-between gap-x-3 gap-y-2">
              <p className="text-xs text-warn/80 flex-1 max-md:basis-40 min-w-0">
                <span className="text-white/80">{c.raw}</span>
                {" → "}
                <span className="text-white/80">{c.name}</span>
                {c.reason === "high"
                  ? <>: {c.score.toLocaleString()}, far above their best of {c.best.toLocaleString()}</>
                  : <>: {c.score.toLocaleString()}, far below their average of {c.average.toLocaleString()}</>}
              </p>
              {!viewingLastScan && c.main && (
              <Button
                size="sm"
                variant="warn"
                loading={mainBusy.has(`${c.main}:${c.name}`)}
                onClick={() => linkMain(c.main!, c.name, c.fingerprint)}
                className="hit-area flex-shrink-0 max-md:ml-auto"
              >
                Link and Save
              </Button>
              )}
            </div>
          ))}
        </div>
      </div>
    )}

    {/* Linked members with no row */}
    {extras.missing.length > 0 && (
      <div className="bg-danger/10 border border-danger/30 rounded-control p-3">
        <div className="flex items-center gap-2 mb-2">
          <IconWarning className="text-danger-light flex-shrink-0" size="button" />
          <span className="text-xs font-medium text-danger-text uppercase tracking-wide">
            No Row Found ({extras.missing.length})
          </span>
        </div>
        <div className="space-y-1.5 max-h-60 overflow-y-auto">
          {extras.missing.map((m) => (
            <div key={m.discordId} className="flex max-md:flex-wrap items-center justify-between gap-x-3 gap-y-2">
              <p className="text-xs text-danger-text flex-1 max-md:basis-40 min-w-0">
                <span className="text-white/80">{m.characters.join(" / ")}</span>
                {m.suggestion && (
                  <span className="text-tertiary/50">
                    , maybe {m.suggestion.display} ({m.suggestion.score.toLocaleString()}, by {m.suggestion.by})
                  </span>
                )}
              </p>
              {!viewingLastScan && m.suggestion && (
              <Button
                size="sm"
                variant="primary"
                loading={mainBusy.has(`${m.suggestion.main}:${m.suggestion.character}`)}
                onClick={() => linkMain(m.suggestion!.main, m.suggestion!.character, m.fingerprint)}
                className="hit-area flex-shrink-0 max-md:ml-auto"
              >
                Link {m.suggestion.main} → {m.suggestion.character}
              </Button>
              )}
            </div>
          ))}
        </div>
      </div>
    )}

    {/* Not found */}
    {results.notFound.length > 0 && (
      <div className="bg-danger/10 border border-danger/30 rounded-control p-3">
        <div className="flex items-center gap-2 mb-2">
          <IconWarning className="text-danger-light flex-shrink-0" size="button" />
          <span className="text-xs font-medium text-danger-text uppercase tracking-wide">
            Not Found ({results.notFound.length})
          </span>
        </div>
        <div className="space-y-1.5">
          {results.notFound.map((nf, i) => (
            <div key={i} className="flex max-md:flex-wrap items-center justify-between gap-x-3 gap-y-2">
              <p className="text-xs text-danger-text flex-1 max-md:basis-40 min-w-0">
                <span className="text-white/80">{nf.name}</span>
                {nf.previouslyScanned && (
                  <span className="ml-1.5 text-tertiary/50">(renamed or unlinked)</span>
                )}
                {nf.suggestions && (
                  <span className="ml-1.5 text-tertiary/50">(could be {nf.suggestions.join(", ")})</span>
                )}
              </p>
              {!viewingLastScan && (
              <Button
                size="sm"
                variant="primary"
                onClick={() => { setExceptionModal({ exception: nf.name }); setExceptionCharInput(""); }}
                className="hit-area flex-shrink-0 max-md:ml-auto"
              >
                Add Exception
              </Button>
              )}
            </div>
          ))}
        </div>
      </div>
    )}

    {/* No-alerts empty state */}
    {results.anomalies.length === 0 && results.success.filter(e => e.sandbag).length === 0 && results.notFound.length === 0 && results.learned.length === 0 && extras.conflicts.length === 0 && extras.checks.length === 0 && extras.missing.length === 0 && (
      <EmptyState icon={<IconCheck size="state" />} message="No issues" className="py-12" />
    )}
    </>
  );
};

import { formatWeek, getCulvertWednesday } from "../../../lib/culvertWeek";
import type {
  ScanAggregate,
  ScanAnomaly,
  ScanImageExtras,
  ScanImageResult,
  ScanMissing,
  ScanResultEntry,
  ScanTableSort,
} from "../types";

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

export const SCAN_CONCURRENCY = 3;

export const extrasOf = (data: ScanImageResult): ScanImageExtras => ({
  conflicts: data.conflicts ?? [],
  checks: data.checks ?? [],
  missing: data.missing ?? [],
});

const asAbsent = (e: { name: string; score: number }): ScanResultEntry => ({ ...e, sandbag: false, isNaN: false, absent: true as const });

/**
 * Combine every image's extras. Each image only shows part of the guild, so a person is missing only
 * when no image has a row for them, and their likeliest row is taken from whichever image had one.
 */
export function deriveExtras(perImage: Record<string, ScanImageExtras>) {
  const entries = Object.entries(perImage);
  const conflicts = entries.flatMap(([fingerprint, e]) => e.conflicts.map((c) => ({ ...c, fingerprint })));
  const checks = entries.flatMap(([fingerprint, e]) => e.checks.map((c) => ({ ...c, fingerprint })));
  let missing: Map<string, ScanMissing & { fingerprint?: string }> | null = null;
  for (const [fingerprint, e] of entries) {
    const here = new Map(e.missing.map((m) => [m.discordId, m]));
    if (!missing) {
      missing = new Map(e.missing.map((m) => [m.discordId, { ...m, fingerprint: m.suggestion ? fingerprint : undefined }]));
      continue;
    }
    for (const [id, m] of missing) {
      const other = here.get(id);
      if (!other) missing.delete(id);
      else if (other.suggestion && (!m.suggestion || (m.suggestion.by === "score" && other.suggestion.by === "name"))) {
        missing.set(id, { ...other, fingerprint });
      }
    }
  }
  const missingList = missing ? [...missing.values()] : [];
  missingList.sort((a, b) => Number(!a.suggestion) - Number(!b.suggestion) || a.characters[0].localeCompare(b.characters[0]));
  return { conflicts, checks, missing: missingList };
}

/** Numeric rank for status-based sorting (lower = higher priority / "worse" status). */
export function statusRank(entry: ScanResultEntry, isAnomaly: boolean): number {
  if (entry.isNaN) return 0;
  if (isAnomaly) return 1;
  if (entry.sandbag) return 2;
  if (entry.absent) return 3;
  if (entry.score === 0) return 4;
  return 5;
}

export function sortScanEntries(entries: ScanResultEntry[], sort: ScanTableSort, anomalyNames: Set<string>) {
  if (!sort) return entries;
  const dir = sort.dir === "asc" ? 1 : -1;
  return [...entries].sort((a, b) => {
    if (sort.field === "name") return dir * a.name.localeCompare(b.name);
    if (sort.field === "score") return dir * (a.score - b.score);
    if (sort.field === "status") return dir * (statusRank(a, anomalyNames.has(a.name)) - statusRank(b, anomalyNames.has(b.name)));
    return 0;
  });
}

/** The scanned week as a range, Wednesday to the next ("Nov 18 – Nov 25"), for the Scan Overview title. */
export function scanWeekRange(week: string, now = new Date()) {
  const end = new Date(new Date(week).getTime() + 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  return `${formatWeek(week, now)} – ${formatWeek(end, now)}`;
}

export function scanWeekLabel(week: string) {
  if (week === getCulvertWednesday(0)) return `This Week (${formatWeek(week)})`;
  if (week === getCulvertWednesday(-1)) return `Last Week (${formatWeek(week)})`;
  return `Week of ${formatWeek(week)}`;
}

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
// Scan

/** Runs fn over items with at most `limit` in flight; results keep the items' order. */
export async function settleWithLimit<T, R>(items: T[], limit: number, fn: (item: T, index: number) => Promise<R>) {
  const results: PromiseSettledResult<R>[] = new Array(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const i = next++;
      try {
        results[i] = { status: "fulfilled", value: await fn(items[i], i) };
      } catch (reason) {
        results[i] = { status: "rejected", reason };
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}

/**
 * Culvert screenshots are submitted in descending order, so each score should be ≤ the one before.
 * When an entry is LOWER than the one that follows it, that entry is the anomaly; a sandbag that
 * breaks the chain (Karrot → RevHero sandbag → cebi) is flagged rather than the row after it.
 */
export function detectAnomalies(success: ScanResultEntry[]): ScanAnomaly[] {
  const anomalies: ScanAnomaly[] = [];
  let lastScore: number | null = null;
  let lastNonSandbagScore: number | null = null;
  let prevEntry: ScanResultEntry | null = null;
  let prevEntryRefScore: number | null = null; // lastNonSandbagScore at the time prevEntry was processed
  for (const entry of success) {
    if (!entry.isNaN && entry.score > 0) {
      if (!entry.sandbag && lastScore !== null && entry.score > lastScore) {
        if (prevEntry?.sandbag) {
          anomalies.push({ name: prevEntry.name, score: prevEntry.score, previousScore: prevEntryRefScore ?? lastScore });
        } else {
          anomalies.push({ name: entry.name, score: entry.score, previousScore: lastNonSandbagScore ?? lastScore });
        }
      }
      prevEntryRefScore = lastNonSandbagScore;
      prevEntry = entry;
      lastScore = entry.score;
      if (!entry.sandbag) lastNonSandbagScore = entry.score;
    }
  }

  for (const entry of success) {
    if (entry.name.trim().length <= 2) {
      anomalies.push({ name: entry.name, score: entry.score, reason: "Name too short, likely misread" });
    }
  }

  for (const entry of success) {
    if (!entry.isNaN && entry.score > 0) {
      if (entry.score >= 1_000_000 || entry.score <= 9999) {
        anomalies.push({ name: entry.name, score: entry.score, reason: "Unusual score value" });
      }
    }
  }

  // A zero between two real scores is more likely a missed read than a real zero
  for (let i = 1; i < success.length - 1; i++) {
    const entry = success[i];
    if (!entry.isNaN && entry.score === 0) {
      const prev = success[i - 1];
      const next = success[i + 1];
      if (prev.score > 0 && !prev.isNaN && next.score > 0 && !next.isNaN) {
        anomalies.push({ name: entry.name, score: 0, reason: "Zero score, likely misread" });
      }
    }
  }
  return anomalies;
}

/** Combines the images that scanned, in upload order, into one result. */
export function aggregateScans(scans: { fingerprint: string; data: ScanImageResult }[]): ScanAggregate {
  const aggregated: ScanAggregate = {
    success: [],
    notFound: [],
    nanScores: [],
    zeroScores: [],
    absentScores: [],
    totalSuccess: 0,
    totalFailure: 0,
    totalScanned: 0,
    week: "",
    anomalies: [],
    learned: [],
    perImage: {},
  };
  for (const { fingerprint, data } of scans) {
    aggregated.week = data.week;
    aggregated.success.push(...data.success);
    aggregated.notFound.push(...data.notFound);
    aggregated.learned.push(...(data.learned ?? []).map((l) => ({ ...l, fingerprint })));
    aggregated.perImage[fingerprint] = extrasOf(data);
    aggregated.nanScores.push(...data.nanScores);
    aggregated.zeroScores.push(...data.zeroScores);
    aggregated.absentScores.push(...(data.absentScores ?? []).map(asAbsent));
    aggregated.totalSuccess += data.totalSuccess;
    aggregated.totalFailure += data.totalFailure;
    aggregated.totalScanned += data.totalScanned;
  }
  aggregated.anomalies = detectAnomalies(aggregated.success);
  return aggregated;
}

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
// Rescan

/**
 * Folds one image's rescan into the result. prevNotFoundForImage is what this image's last scan
 * could not match, by OCR name: after an exception the rescan returns the DB name instead, so the
 * old OCR name is resolved by its absence ("Antolla" → "Dánnis"), not by a name match.
 */
export function mergeRescan(
  prev: ScanAggregate,
  data: ScanImageResult,
  fingerprint: string,
  prevNotFoundForImage: string[],
  manuallyCorrected: Set<string>
): ScanAggregate {
  const newSuccessNames = new Set(data.success.map((e) => e.name));
  const mergedSuccess = prev.success.map((e) =>
    newSuccessNames.has(e.name) && !manuallyCorrected.has(e.name)
      ? data.success.find((n) => n.name === e.name)!
      : e
  );
  // New rows go next to their scan neighbours rather than at the end
  for (const entry of data.success) {
    if (prev.success.some((e) => e.name === entry.name)) continue;
    const entryIdx = data.success.findIndex((e) => e.name === entry.name);
    let insertIdx = mergedSuccess.length;
    for (let j = entryIdx - 1; j >= 0; j--) {
      const neighborName = data.success[j].name;
      const pos = mergedSuccess.findIndex((e) => e.name === neighborName);
      if (pos !== -1) { insertIdx = pos + 1; break; }
    }
    if (insertIdx === mergedSuccess.length) {
      for (let j = entryIdx + 1; j < data.success.length; j++) {
        const neighborName = data.success[j].name;
        const pos = mergedSuccess.findIndex((e) => e.name === neighborName);
        if (pos !== -1) { insertIdx = pos; break; }
      }
    }
    mergedSuccess.splice(insertIdx, 0, entry);
  }

  const newNotFoundForImage = new Set(data.notFound.map((nf) => nf.name));
  const resolvedOcrNames = new Set(prevNotFoundForImage.filter((n) => !newNotFoundForImage.has(n)));
  const foundNames = new Set(data.success.map((e) => e.name));
  const mergedNotFound = prev.notFound.filter((nf) => !resolvedOcrNames.has(nf.name) && !foundNames.has(nf.name));
  for (const nf of data.notFound) {
    if (!mergedNotFound.some((existing) => existing.name === nf.name)) {
      mergedNotFound.push(nf);
    }
  }

  const mergedNan = [...prev.nanScores];
  for (const n of data.nanScores) {
    if (!mergedNan.some((x) => x.name === n.name)) mergedNan.push(n);
  }
  const mergedZero = [...prev.zeroScores];
  for (const z of data.zeroScores) {
    if (!mergedZero.some((x) => x.name === z.name)) mergedZero.push(z);
  }

  const newAbsentNames = new Set((data.absentScores ?? []).map((e) => e.name));
  const mergedAbsent = [
    ...(prev.absentScores ?? []).filter((e) => !newAbsentNames.has(e.name)),
    ...(data.absentScores ?? []).map(asAbsent),
  ];

  // A link learned on the first pass is a mapping now, so a rescan won't report it again: keep it
  const mergedLearned = [...prev.learned];
  for (const l of data.learned ?? []) {
    if (!mergedLearned.some((x) => x.id === l.id)) mergedLearned.push({ ...l, fingerprint });
  }

  // Totals come from the merged lists so a rescan never inflates them
  return {
    ...prev,
    success: mergedSuccess,
    notFound: mergedNotFound,
    learned: mergedLearned,
    perImage: { ...prev.perImage, [fingerprint]: extrasOf(data) },
    nanScores: mergedNan,
    zeroScores: mergedZero,
    absentScores: mergedAbsent,
    totalSuccess: mergedSuccess.length,
    totalFailure: mergedNotFound.length,
    totalScanned: mergedSuccess.length + mergedNotFound.length,
  };
}

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

/** The one toast for a drop or paste that held images already in the queue. */
export const duplicateToast = (count: number): string =>
  `Skipped ${count} duplicate ${count === 1 ? "image" : "images"}`;

import { afterEach, describe, expect, test, vi } from "vitest";
import { getCulvertWednesday } from "../../../lib/culvertWeek";
import {
  aggregateScans,
  deriveExtras,
  detectAnomalies,
  duplicateToast,
  mergeRescan,
  scanWeekLabel,
  scanWeekRange,
  settleWithLimit,
  sortScanEntries,
} from "./logic";
import type { ScanAggregate, ScanImageResult, ScanMissing, ScanResultEntry } from "../types";

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

const row = (name: string, score: number, extra: Partial<ScanResultEntry> = {}): ScanResultEntry => ({
  name, score, sandbag: false, isNaN: false, ...extra,
});

const image = (data: Partial<ScanImageResult>): ScanImageResult => ({
  week: "2026-11-25",
  success: [],
  notFound: [],
  nanScores: [],
  zeroScores: [],
  absentScores: [],
  totalSuccess: data.success?.length ?? 0,
  totalFailure: data.notFound?.length ?? 0,
  totalScanned: (data.success?.length ?? 0) + (data.notFound?.length ?? 0),
  ...data,
});

const names = (entries: { name: string }[]) => entries.map((e) => e.name);

afterEach(() => {
  vi.useRealTimers();
});

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

describe("week choice around the Thursday 00:00 UTC reset", () => {
  test("the last second of Wednesday still belongs to the week before", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-11-25T23:59:59Z"));
    expect(getCulvertWednesday(0)).toBe("2026-11-18");
    expect(getCulvertWednesday(-1)).toBe("2026-11-11");
  });

  test("the reset moves both weeks on by seven days", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-11-26T00:00:00Z"));
    expect(getCulvertWednesday(0)).toBe("2026-11-25");
    expect(getCulvertWednesday(-1)).toBe("2026-11-18");
  });

  test("a week across a month and year boundary", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2027-01-01T12:00:00Z"));
    expect(getCulvertWednesday(0)).toBe("2026-12-30");
    expect(getCulvertWednesday(-1)).toBe("2026-12-23");
  });

  test("the Scan Overview title names the week as a range, with a year only when it is not this year", () => {
    const now = new Date("2026-11-28T10:00:00Z");
    expect(scanWeekRange("2026-11-18", now)).toBe("Nov 18 – Nov 25");
    expect(scanWeekRange("2026-12-30", now)).toBe("Dec 30 – Jan 6, 2027");
    expect(scanWeekRange("2025-12-31", now)).toBe("Dec 31, 2025 – Jan 7");
  });

  test("the action log label names this week and last week", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-11-28T10:00:00Z"));
    expect(scanWeekLabel("2026-11-25")).toBe("This Week (Nov 25)");
    expect(scanWeekLabel("2026-11-18")).toBe("Last Week (Nov 18)");
    expect(scanWeekLabel("2026-11-11")).toBe("Week of Nov 11");
    expect(scanWeekLabel("2025-12-31")).toBe("Week of Dec 31, 2025");
  });
});

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

describe("anomaly detection", () => {
  test("a descending list has none", () => {
    expect(detectAnomalies([row("Alpha", 500_000), row("Bravo", 400_000), row("Carly", 300_000)])).toEqual([]);
  });

  test("a score higher than the one before it is flagged", () => {
    expect(detectAnomalies([row("Alpha", 500_000), row("Bravo", 300_000), row("Carly", 400_000)])).toEqual([
      { name: "Carly", score: 400_000, previousScore: 300_000 },
    ]);
  });

  test("a sandbag that breaks the order is flagged, not the row after it", () => {
    const rows = [row("Karrot", 500_000), row("RevHero", 200_000, { sandbag: true }), row("cebi", 450_000)];
    expect(detectAnomalies(rows)).toEqual([{ name: "RevHero", score: 200_000, previousScore: 500_000 }]);
  });

  test("short names, unusual scores and a zero between two scores", () => {
    const anomalies = detectAnomalies([
      row("Alpha", 1_200_000),
      row("ab", 900_000),
      row("Bravo", 0),
      row("Carly", 5_000),
      row("Delta", 0),
    ]);
    expect(anomalies).toEqual([
      { name: "ab", score: 900_000, reason: "Name too short, likely misread" },
      { name: "Alpha", score: 1_200_000, reason: "Unusual score value" },
      { name: "Carly", score: 5_000, reason: "Unusual score value" },
      { name: "Bravo", score: 0, reason: "Zero score, likely misread" },
    ]);
  });

  test("NaN rows are skipped for ordering", () => {
    expect(detectAnomalies([row("Alpha", 500_000), row("Bravo", NaN, { isNaN: true }), row("Carly", 400_000)])).toEqual([]);
  });
});

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

describe("aggregating screenshots", () => {
  test("rows keep upload order, absent rows are marked and totals add up", () => {
    const result = aggregateScans([
      { fingerprint: "a", data: image({ success: [row("Alpha", 500_000)], absentScores: [{ name: "Echo", score: 0 }] }) },
      { fingerprint: "b", data: image({ success: [row("Bravo", 400_000)], notFound: [{ name: "Zulu" }] }) },
    ]);
    expect(names(result.success)).toEqual(["Alpha", "Bravo"]);
    expect(result.absentScores).toEqual([{ name: "Echo", score: 0, sandbag: false, isNaN: false, absent: true }]);
    expect(result.totalScanned).toBe(3);
    expect(result.week).toBe("2026-11-25");
  });

  test("the renamed or unlinked flag from the bot reaches the not-found list", () => {
    const result = aggregateScans([
      { fingerprint: "a", data: image({ notFound: [{ name: "OldName", previouslyScanned: true }, { name: "Newbie" }] }) },
    ]);
    expect(result.notFound).toEqual([{ name: "OldName", previouslyScanned: true }, { name: "Newbie" }]);
  });

  test("a person is missing only when no screenshot has a row for them", () => {
    const missing = (id: string, by?: "name" | "score"): ScanMissing => ({
      discordId: id,
      characters: [`char-${id}`],
      suggestion: by ? { raw: "r", display: "d", main: "m", character: `char-${id}`, score: 1, by } : null,
    });
    const extras = deriveExtras({
      a: { conflicts: [], checks: [], missing: [missing("1"), missing("2", "score"), missing("3")] },
      b: { conflicts: [], checks: [], missing: [missing("2", "name"), missing("3")] },
    });
    // 1 has a row in b; 2 takes b's name match over a's score match
    expect(extras.missing.map((m) => [m.discordId, m.suggestion?.by ?? null, m.fingerprint])).toEqual([
      ["2", "name", "b"],
      ["3", null, undefined],
    ]);
  });
});

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

describe("merging a rescan of an overlapping screenshot", () => {
  const base = (): ScanAggregate => aggregateScans([
    { fingerprint: "a", data: image({ success: [row("Alpha", 500_000), row("Carly", 300_000)], notFound: [{ name: "Antolla" }] }) },
    { fingerprint: "b", data: image({ success: [row("Delta", 200_000)], notFound: [{ name: "Ghost", previouslyScanned: true }] }) },
  ]);

  test("rows the rescan sees again are replaced, not duplicated", () => {
    const merged = mergeRescan(base(), image({ success: [row("Alpha", 510_000), row("Carly", 300_000)] }), "a", [], new Set());
    expect(merged.success.map((e) => [e.name, e.score])).toEqual([["Alpha", 510_000], ["Carly", 300_000], ["Delta", 200_000]]);
    expect(merged.totalSuccess).toBe(3);
  });

  test("a score corrected by hand survives the rescan", () => {
    const merged = mergeRescan(base(), image({ success: [row("Alpha", 1)] }), "a", [], new Set(["Alpha"]));
    expect(merged.success[0]).toEqual(row("Alpha", 500_000));
  });

  test("a new row goes next to its neighbour from the same screenshot", () => {
    const merged = mergeRescan(base(), image({ success: [row("Alpha", 500_000), row("Bravo", 400_000), row("Carly", 300_000)] }), "a", [], new Set());
    expect(names(merged.success)).toEqual(["Alpha", "Bravo", "Carly", "Delta"]);
  });

  test("an OCR name fixed by an exception leaves Not Found, even though the rescan returns the DB name", () => {
    const merged = mergeRescan(base(), image({ success: [row("Alpha", 500_000), row("Dánnis", 250_000)] }), "a", ["Antolla"], new Set());
    expect(names(merged.notFound)).toEqual(["Ghost"]);
    expect(merged.totalFailure).toBe(1);
    expect(merged.totalScanned).toBe(merged.success.length + 1);
  });

  test("not-found names from other screenshots keep their renamed or unlinked flag", () => {
    const merged = mergeRescan(base(), image({ notFound: [{ name: "Antolla" }, { name: "Late", previouslyScanned: true }] }), "a", ["Antolla"], new Set());
    expect(merged.notFound).toEqual([{ name: "Antolla" }, { name: "Ghost", previouslyScanned: true }, { name: "Late", previouslyScanned: true }]);
  });

  test("learned mains are kept once and only this image's extras are replaced", () => {
    const learned = { id: "L1", key: "Main", name: "Alpha", raw: "Alpha [Main]", replaces: null };
    const first = mergeRescan(base(), image({ learned: [learned], checks: [] }), "a", [], new Set());
    const second = mergeRescan(first, image({ learned: [learned] }), "a", [], new Set());
    expect(second.learned).toEqual([{ ...learned, fingerprint: "a" }]);
    expect(Object.keys(second.perImage).sort()).toEqual(["a", "b"]);
  });

  test("absent rows are replaced by name", () => {
    const withAbsent = mergeRescan(base(), image({ absentScores: [{ name: "Echo", score: 0 }] }), "a", [], new Set());
    const again = mergeRescan(withAbsent, image({ absentScores: [{ name: "Echo", score: 0 }] }), "a", [], new Set());
    expect(names(again.absentScores)).toEqual(["Echo"]);
  });
});

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

describe("sorting and concurrency", () => {
  test("status sort puts the worst rows first", () => {
    const rows = [row("Fine", 400_000), row("Zero", 0), row("Odd", 300_000), row("Bag", 200_000, { sandbag: true }), row("Nan", NaN, { isNaN: true })];
    expect(names(sortScanEntries(rows, { field: "status", dir: "asc" }, new Set(["Odd"])))).toEqual(["Nan", "Odd", "Bag", "Zero", "Fine"]);
    expect(sortScanEntries(rows, null, new Set())).toBe(rows);
  });

  test("at most the limit run at once, results keep their order and failures are kept", async () => {
    let inFlight = 0;
    let peak = 0;
    const results = await settleWithLimit([1, 2, 3, 4, 5, 6, 7], 3, async (n) => {
      inFlight++;
      peak = Math.max(peak, inFlight);
      await new Promise((r) => setTimeout(r, 8 - n));
      inFlight--;
      if (n === 4) throw new Error("boom");
      return n * 10;
    });
    expect(peak).toBe(3);
    expect(results.map((r) => (r.status === "fulfilled" ? r.value : "failed"))).toEqual([10, 20, 30, "failed", 50, 60, 70]);
  });
});

describe("duplicateToast", () => {
  test("counts the skipped images in one line", () => {
    expect(duplicateToast(1)).toBe("Skipped 1 duplicate image");
    expect(duplicateToast(3)).toBe("Skipped 3 duplicate images");
  });
});

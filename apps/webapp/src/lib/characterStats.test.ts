import { describe, expect, it } from "vitest";
import {
  byWeek,
  formatWeek,
  formatWeekShort,
  lifetimeScore,
  participation,
  personalBest,
  scoreForWeek,
  trend,
} from "./characterStats";

const scores = [
  { date: "2026-11-18", score: 0 },
  { date: "2026-11-04", score: 12000 },
  { date: "2026-11-11", score: 9000 },
  { date: "2026-11-25", score: 15000 },
];

describe("characterStats", () => {
  it("orders weeks oldest first", () => {
    expect(byWeek(scores).map((s) => s.date)).toEqual(["2026-11-04", "2026-11-11", "2026-11-18", "2026-11-25"]);
  });

  it("finds this week's score, or none yet", () => {
    expect(scoreForWeek(scores, "2026-11-25")).toBe(15000);
    expect(scoreForWeek(scores, "2026-12-02")).toBeNull();
    expect(scoreForWeek(scores, "2026-11-18")).toBe(0);
  });

  it("has no best, no participation and a lifetime of 0 with no scores", () => {
    expect(personalBest([])).toBeNull();
    expect(participation([])).toBeNull();
    expect(lifetimeScore([])).toBe(0);
  });

  it("counts a 0 as a missed week", () => {
    expect(participation(scores)).toEqual({ played: 3, total: 4, percent: 75 });
    expect(personalBest(scores)).toBe(15000);
    expect(lifetimeScore(scores)).toBe(36000);
  });

  it("marks each week against the one before", () => {
    const sorted = byWeek(scores);
    expect(sorted.map((_, i) => trend(sorted, i))).toEqual(["uptrend", "downtrend", "invalid", "uptrend"]);
  });

  it("shows week dates in UTC, never a day early", () => {
    expect(formatWeek("2026-11-25")).toBe("Nov 25, 2026");
    expect(formatWeekShort("2026-11-25")).toBe("11/25");
  });
});

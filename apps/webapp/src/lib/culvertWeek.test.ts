import { describe, expect, it } from "vitest";
import { formatWeek } from "./culvertWeek";

const NOW = new Date("2026-12-02T12:00:00Z");

describe("formatWeek", () => {
  it("writes a week of this year as month and day", () => {
    expect(formatWeek("2026-11-25", NOW)).toBe("Nov 25");
    expect(formatWeek("2026-01-07", NOW)).toBe("Jan 7");
  });

  it("adds the year only when the week is from another year", () => {
    expect(formatWeek("2025-12-31", NOW)).toBe("Dec 31, 2025");
    expect(formatWeek("2027-01-06", NOW)).toBe("Jan 6, 2027");
  });

  it("reads the week in UTC, never a day early", () => {
    // Just after midnight UTC on Jan 1 is still Dec 31 west of UTC; the week stays in this year
    expect(formatWeek("2026-01-01", new Date("2026-01-01T00:30:00Z"))).toBe("Jan 1");
    expect(formatWeek("2026-11-25", NOW)).not.toBe("Nov 24");
  });
});

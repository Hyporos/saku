import { describe, expect, it } from "vitest";
import { displaySchedule, hasOwnZone, zoneNote, zoneTag } from "./scheduleZone";

const TORONTO = "America/Toronto";

// The weekly checklist: Thursday 00:00 UTC, the game's reset
const checklist = (nextRun: string | null) => ({ days: [4], effectiveHour: 0, effectiveMinute: 0, nextRun, timeZone: "UTC" });

describe("displaySchedule", () => {
  it("leaves a task without its own zone as it is", () => {
    const task = { days: [3], effectiveHour: 19, effectiveMinute: 0, nextRun: "2026-12-02T00:00:00.000Z" };
    expect(displaySchedule(task, TORONTO)).toEqual({ days: [3], hour: 19, minute: 0 });
  });

  it("leaves a task in the tab's own zone as it is", () => {
    const task = { days: [3], effectiveHour: 19, effectiveMinute: 0, nextRun: null, timeZone: TORONTO };
    expect(displaySchedule(task, TORONTO)).toEqual({ days: [3], hour: 19, minute: 0 });
  });

  it("reads Thursday 00:00 UTC as Wednesday 7 PM in a Toronto winter", () => {
    expect(displaySchedule(checklist("2026-12-03T00:00:00.000Z"), TORONTO)).toEqual({ days: [3], hour: 19, minute: 0 });
  });

  it("reads it as Wednesday 8 PM in a Toronto summer", () => {
    expect(displaySchedule(checklist("2026-07-02T00:00:00.000Z"), TORONTO)).toEqual({ days: [3], hour: 20, minute: 0 });
  });

  it("wraps Sunday back to Saturday", () => {
    const mp = { days: [0], effectiveHour: 0, nextRun: "2026-12-06T00:00:00.000Z", timeZone: "UTC" };
    expect(displaySchedule(mp, TORONTO)).toEqual({ days: [6], hour: 19, minute: 0 });
  });

  it("moves a daily time without days", () => {
    const daily = { days: [], effectiveHour: 2, effectiveMinute: 30, nextRun: "2026-12-03T02:30:00.000Z", timeZone: "UTC" };
    expect(displaySchedule(daily, TORONTO)).toEqual({ days: [], hour: 21, minute: 30 });
  });

  it("uses the offset now when there is no next run", () => {
    const now = new Date("2026-07-01T12:00:00.000Z");
    expect(displaySchedule(checklist(null), TORONTO, now)).toEqual({ days: [3], hour: 20, minute: 0 });
  });
});

describe("zoneNote", () => {
  it("says nothing for a task in the tab's zone or without one", () => {
    expect(zoneNote({ days: [], effectiveHour: 8, nextRun: null }, TORONTO)).toBeNull();
    expect(zoneNote({ days: [], effectiveHour: 8, nextRun: null, timeZone: TORONTO }, TORONTO)).toBeNull();
    expect(hasOwnZone(checklist(null), null)).toBe(false);
  });

  it("names the game's reset and the hour it moves", () => {
    expect(zoneNote(checklist(null), TORONTO)).toBe(
      "Follows the game's reset (00:00 UTC), so in Toronto time it moves by an hour between summer and winter."
    );
  });
});

describe("zoneTag", () => {
  it("tags a task on the game's reset, and nothing whose time does not move", () => {
    expect(zoneTag(checklist(null), TORONTO)).toBe("Reset");
    expect(zoneTag({ days: [], effectiveHour: 8, nextRun: null }, TORONTO)).toBeNull();
    expect(zoneTag({ days: [], effectiveHour: 8, nextRun: null, timeZone: TORONTO }, TORONTO)).toBeNull();
  });

  it("names another zone a task keeps", () => {
    expect(zoneTag({ days: [], effectiveHour: 8, nextRun: null, timeZone: "Asia/Tokyo" }, TORONTO)).toBe("Tokyo time");
  });
});

import { describe, expect, test, vi } from "vitest";
import {
  charDetailForSlug,
  charSlug,
  normalizeCharName,
  rgbCss,
  sectionForPath,
  sectionForUrl,
  toInputDate,
  toStoredDate,
  toggleAll,
  toggleSel,
  toggleSort,
  toolSectionForPath,
  zoneLabel,
} from "./utils";
import type { UserDoc } from "./types";

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

const char = (name: string, scores: number[] = []) => ({
  name,
  avatar: "",
  memberSince: "Jan 01, 2025",
  graphColor: "255,189,213",
  scores: scores.map((score, i) => ({ date: `2026-01-0${i + 1}`, score })),
});

const users: UserDoc[] = [
  { _id: "u1", graphColor: "", characters: [char("Dánnis", [100, 0, 300, 400]), char("Bee Keeper")] },
  { _id: "u2", graphColor: "", characters: [char("dannis"), char("Dannis")] },
];

describe("dates and colours", () => {
  test("stored and input dates convert both ways", () => {
    expect(toInputDate("Mar 05, 2025")).toBe("2025-03-05");
    expect(toStoredDate("2025-03-05")).toBe("Mar 05, 2025");
    expect(toInputDate("not a date")).toBe("");
    expect(toStoredDate("not a date")).toBe("not a date");
  });

  test("rgbCss wraps the stored triple", () => {
    expect(rgbCss("255,189,213")).toBe("rgb(255,189,213)");
  });
});

describe("character slugs", () => {
  test("normalising keeps accents and joins words", () => {
    expect(normalizeCharName("  Bee   Keeper ")).toBe("bee-keeper");
    expect(normalizeCharName("Dánnis")).toBe("dánnis");
  });

  test("names that normalise the same get numbered in a stable order", () => {
    const all = [
      { name: "Dannis", userId: "u2" },
      { name: "dannis", userId: "u2" },
      { name: "Dánnis", userId: "u1" },
    ];
    expect(charSlug("dannis", all)).toBe("dannis");
    expect(charSlug("Dannis", all)).toBe("dannis_2");
    expect(charSlug("Dánnis", all)).toBe("dánnis");
  });

  test("a slug finds its character with counts worked out", () => {
    expect(charDetailForSlug(users, "dánnis")).toMatchObject({
      name: "Dánnis",
      userId: "u1",
      scoreCount: 4,
      participationRate: 75,
    });
    expect(charDetailForSlug(users, "dannis_2")).toMatchObject({ name: "Dannis", userId: "u2", participationRate: 0 });
    expect(charDetailForSlug(users, "nobody")).toBeNull();
  });
});

describe("admin routes", () => {
  test("paths map to their section, users by default", () => {
    expect(sectionForPath("/admin/characters/dannis")).toBe("characters");
    expect(sectionForPath("/admin/exceptions")).toBe("exceptions");
    expect(sectionForPath("/admin/scanner")).toBe("users");
  });

  test("tool paths map to their tool, anything else to none", () => {
    expect(toolSectionForPath("/admin/scanner")).toBe("scanner");
    expect(toolSectionForPath("/admin/action-log")).toBe("action-log");
    expect(toolSectionForPath("/admin/scheduled-tasks")).toBe("scheduled-tasks");
    expect(toolSectionForPath("/admin/users")).toBeNull();
  });

  test("a plain section URL names the section it shows, so Back and Forward follow it", () => {
    expect(sectionForUrl("/admin/scores")).toBe("scores");
    expect(sectionForUrl("/admin/exceptions/")).toBe("exceptions");
    expect(sectionForUrl("/admin/characters")).toBe("characters");
    expect(sectionForUrl("/admin")).toBe("users");
    expect(sectionForUrl("/admin/users")).toBe("users");
  });

  test("detail pages, tools and other paths name no section", () => {
    expect(sectionForUrl("/admin/characters/dannis")).toBeNull();
    expect(sectionForUrl("/admin/users/123")).toBeNull();
    expect(sectionForUrl("/admin/scanner")).toBeNull();
    expect(sectionForUrl("/admin/scoresx")).toBeNull();
    expect(sectionForUrl("/dashboard")).toBeNull();
  });
});

describe("selection and sort", () => {
  test("sort cycles ascending, descending, off, and restarts on a new column", () => {
    const setter = vi.fn();
    toggleSort(null, "score", setter);
    toggleSort({ field: "score", dir: "asc" }, "score", setter);
    toggleSort({ field: "score", dir: "desc" }, "score", setter);
    toggleSort({ field: "score", dir: "desc" }, "name", setter);
    expect(setter.mock.calls.map((c) => c[0])).toEqual([
      { field: "score", dir: "asc" },
      { field: "score", dir: "desc" },
      null,
      { field: "name", dir: "asc" },
    ]);
  });

  test("toggleSel adds and removes one key without touching the original set", () => {
    const original = new Set(["a"]);
    const setter = vi.fn();
    toggleSel(original, "b", setter);
    toggleSel(original, "a", setter);
    expect(setter.mock.calls.map((c) => [...c[0]])).toEqual([["a", "b"], []]);
    expect([...original]).toEqual(["a"]);
  });

  test("toggleAll selects everything, or clears when all are selected", () => {
    const setter = vi.fn();
    toggleAll(["a", "b"], new Set(["a"]), setter);
    toggleAll(["a", "b"], new Set(["a", "b"]), setter);
    toggleAll([], new Set(), setter);
    expect(setter.mock.calls.map((c) => [...c[0]])).toEqual([["a", "b"], [], []]);
  });
});

describe("zoneLabel", () => {
  test("names the city of the bot's zone", () => {
    expect(zoneLabel("America/Toronto")).toBe("Toronto time");
    expect(zoneLabel("America/New_York")).toBe("New York time");
    expect(zoneLabel("America/Argentina/Buenos_Aires")).toBe("Buenos Aires time");
  });

  test("UTC stays UTC", () => {
    expect(zoneLabel("UTC")).toBe("UTC");
    expect(zoneLabel("Etc/UTC")).toBe("UTC");
  });
});

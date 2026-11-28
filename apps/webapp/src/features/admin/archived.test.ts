import { describe, expect, test } from "vitest";
import { charactersViewFromSearch, filterArchived, ownerLabel, restoreWording, toArchivedRows } from "./archived";
import type { ArchivedCharacter, LiveUser } from "./types";

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

const archived = (over: Partial<ArchivedCharacter>): ArchivedCharacter => ({
  id: "log1",
  name: "Mapler",
  ownerId: "111",
  memberSince: "Jan 05, 2025",
  scoreCount: 3,
  unlinkedAt: "2026-11-10T12:00:00.000Z",
  unlinkedBy: "999",
  expiresAt: "2027-02-08T12:00:00.000Z",
  daysLeft: 72,
  ...over,
});

const user = (id: string, username: string | null): LiveUser => ({
  id, username, graphColor: "", characterCount: 0, nickname: null, role: null,
});

describe("charactersViewFromSearch", () => {
  test("only ?view=archived opens the Archived view", () => {
    expect(charactersViewFromSearch("?view=archived")).toBe("archived");
    expect(charactersViewFromSearch("view=archived&x=1")).toBe("archived");
    expect(charactersViewFromSearch("")).toBe("active");
    expect(charactersViewFromSearch("?view=Archived")).toBe("active");
    expect(charactersViewFromSearch("?view=other")).toBe("active");
  });
});

describe("toArchivedRows and filterArchived", () => {
  const rows = toArchivedRows(
    [archived({}), archived({ id: "log2", name: "Other Char", ownerId: "222" }), archived({ id: "log3", name: "Lost", ownerId: null })],
    [user("111", "brian"), user("222", null)]
  );

  test("the owner's username comes from the users, empty when there is none", () => {
    expect(rows.map((r) => r.ownerName)).toEqual(["brian", "", ""]);
  });

  test("matches the name with case and outer spaces ignored, the username, or the Discord ID", () => {
    expect(filterArchived(rows, "  OTHER char").map((r) => r.id)).toEqual(["log2"]);
    expect(filterArchived(rows, "BRI").map((r) => r.id)).toEqual(["log1"]);
    expect(filterArchived(rows, "222").map((r) => r.id)).toEqual(["log2"]);
    expect(filterArchived(rows, "")).toHaveLength(3);
  });
});

describe("restore wording", () => {
  test("names the owner by username, else ID", () => {
    expect(ownerLabel({ ownerId: "111", ownerName: "brian" })).toBe("brian");
    expect(ownerLabel({ ownerId: "111", ownerName: "" })).toBe("111");
    expect(ownerLabel({ ownerId: null, ownerName: "" })).toBe("an unknown member");
  });

  test("reads like /character restore", () => {
    const [row] = toArchivedRows([archived({ scoreCount: 1, memberSince: null })], [user("111", "brian")]);
    const wording = restoreWording(row);
    expect(wording.details).toBe("Unlinked Nov 10, 2026 · 1 score, member since unknown");
    expect(wording.done(4)).toBe("Restored Mapler to brian with 4 scores");
  });
});

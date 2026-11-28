import dayjs from "dayjs";
import type { CharDetail, Section, SortState, ToolSection, UserDoc } from "./types";

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

/** Convert stored "R,G,B" string to a CSS color value */
export const rgbCss = (v: string) => `rgb(${v})`;

/** Convert "MMM DD, YYYY" → YYYY-MM-DD for <input type="date"> */
export const toInputDate = (stored: string) => {
  const d = dayjs(stored);
  return d.isValid() ? d.format("YYYY-MM-DD") : "";
};

/** Convert YYYY-MM-DD → "MMM DD, YYYY" for storage */
export const toStoredDate = (input: string) => {
  const d = dayjs(input);
  return d.isValid() ? d.format("MMM DD, YYYY") : input;
};

/** Normalize character name for URL slug while preserving accent distinctions */
export const normalizeCharName = (name: string) =>
  name
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "-");

/**
 * Build a collision-free URL slug for a character name.
 * If two characters normalise to the same slug, the second gets "_2", third "_3", etc.
 * allChars must include ALL characters across all users (the full flat list).
 */
export const charSlug = (
  name: string,
  allChars: Array<{ name: string; userId: string }>
) => {
  const normalized = normalizeCharName(name);
  const matches = allChars
    .filter((c) => normalizeCharName(c.name) === normalized)
    .sort((a, b) => a.name.localeCompare(b.name) || a.userId.localeCompare(b.userId));
  const idx = matches.findIndex((c) => c.name === name);
  return idx <= 0 ? normalized : `${normalized}_${idx + 1}`;
};

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
// Admin routes

/** Every character as { name, userId }, the list charSlug needs. */
export const allCharRefs = (userData: UserDoc[]) =>
  userData.flatMap((u) => u.characters.map((c) => ({ name: c.name, userId: String(u._id) })));

/** The character whose URL slug this is, as a CharDetail, or null. */
export const charDetailForSlug = (userData: UserDoc[], slug: string): CharDetail | null => {
  const allFlat = allCharRefs(userData);
  for (const u of userData) {
    for (const c of u.characters) {
      if (charSlug(c.name, allFlat) === slug) {
        const participated = c.scores.filter((s) => s.score > 0).length;
        const total = c.scores.length;
        return {
          ...c,
          userId: String(u._id),
          scoreCount: total,
          participationRate: total > 0 ? Math.round((participated / total) * 100) : 0,
        };
      }
    }
  }
  return null;
};

/** Maps a URL path to its admin tab section. */
export const sectionForPath = (path: string): Section => {
  if (path.startsWith("/admin/users")) return "users";
  if (path.startsWith("/admin/characters")) return "characters";
  if (path.startsWith("/admin/scores")) return "scores";
  if (path.startsWith("/admin/exceptions")) return "exceptions";
  return "users";
};

/**
 * The section a plain section URL shows (/admin is Users), so Back, Forward, a typed address and a reload
 * all land on it. Null for a detail page (it keeps the section it was opened from), a tool and anything else.
 */
export const sectionForUrl = (path: string): Section | null => {
  const m = path.match(/^\/admin(?:\/(users|characters|scores|exceptions))?\/?$/);
  return m ? ((m[1] as Section | undefined) ?? "users") : null;
};

/** Maps a URL path to its tool section, or null if not on a tool route. */
export const toolSectionForPath = (path: string): ToolSection | null => {
  if (path.startsWith("/admin/scanner")) return "scanner";
  if (path.startsWith("/admin/action-log")) return "action-log";
  if (path.startsWith("/admin/scheduled-tasks")) return "scheduled-tasks";
  return null;
};

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
// Selection and sort, shared by every tab

/** Cycles a column's sort: ascending, then descending, then off. */
export const toggleSort = (
  current: SortState | null,
  field: string,
  setter: (s: SortState | null) => void
) => {
  if (current?.field === field) {
    if (current.dir === "asc") setter({ field, dir: "desc" });
    else setter(null);
  } else {
    setter({ field, dir: "asc" });
  }
};

export const toggleSel = (set: Set<string>, key: string, setter: (s: Set<string>) => void) => {
  const next = new Set(set);
  if (next.has(key)) next.delete(key); else next.add(key);
  setter(next);
};

/** Selects every key, or clears the selection when every key is already selected. */
export const toggleAll = (keys: string[], set: Set<string>, setter: (s: Set<string>) => void) => {
  setter(keys.every((k) => set.has(k)) && keys.length > 0 ? new Set() : new Set(keys));
};

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

/** An IANA zone in words, for "Times are …": "America/Toronto" is "Toronto time", "UTC" stays "UTC". */
export const zoneLabel = (timeZone: string): string => {
  if (/^(Etc\/)?(UTC|GMT)$/i.test(timeZone)) return "UTC";
  const city = timeZone.split("/").pop()?.replace(/_/g, " ").trim();
  return city ? `${city} time` : timeZone;
};

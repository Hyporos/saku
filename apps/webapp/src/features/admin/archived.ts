import dayjs from "dayjs";
import { normalizeCharName } from "./utils";
import type { ArchivedCharacter, ArchivedRow, CharactersView, LiveUser } from "./types";

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
// The Archived view sits in the URL as ?view=archived: /admin/characters/<name> is a character's page.

/** The Characters tab's view for a URL query string. */
export const charactersViewFromSearch = (search: string): CharactersView =>
  new URLSearchParams(search).get("view") === "archived" ? "archived" : "active";

/** The archived characters with their owner's username, which the table shows and sorts by. */
export const toArchivedRows = (archived: ArchivedCharacter[], liveUsers: LiveUser[]): ArchivedRow[] => {
  const usernames = new Map(liveUsers.map((u) => [u.id, u.username]));
  return archived.map((a) => ({ ...a, ownerName: (a.ownerId && usernames.get(a.ownerId)) || "" }));
};

/** The search box: a character name (case ignored, as the Active view matches it), an owner's username, or a Discord ID. */
export const filterArchived = (rows: ArchivedRow[], search: string): ArchivedRow[] => {
  const q = normalizeCharName(search).toLowerCase();
  const raw = search.trim().toLowerCase();
  return rows.filter(
    (r) =>
      normalizeCharName(r.name).toLowerCase().includes(q) ||
      normalizeCharName(r.ownerName).toLowerCase().includes(q) ||
      (r.ownerId ?? "").toLowerCase().includes(raw)
  );
};

export const plural = (n: number, noun: string) => `${n} ${noun}${n === 1 ? "" : "s"}`;

/** Who a row belonged to, in words: the username, else the Discord ID. */
export const ownerLabel = (row: Pick<ArchivedRow, "ownerId" | "ownerName">) =>
  row.ownerName || row.ownerId || "an unknown member";

/** The restore confirm and result, worded as `/character restore` words them in Discord. */
export const restoreWording = (row: ArchivedRow) => ({
  details: `Unlinked ${dayjs(row.unlinkedAt).format("MMM DD, YYYY")} · ${plural(row.scoreCount, "score")}, member since ${
    row.memberSince ?? "unknown"
  }`,
  done: (scoreCount: number) => `Restored ${row.name} to ${ownerLabel(row)} with ${plural(scoreCount, "score")}`,
});

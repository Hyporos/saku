import { createContext, useContext } from "react";
import type { CharDetail, LiveScore, ToolSection, UserDetail } from "./types";

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

/**
 * The slice of the admin state the scanner needs. It changes only when the data or the tool
 * section does, so the scanner (kept mounted while hidden) skips the re-render the full
 * admin context causes on every keystroke in another tab.
 */
export interface AdminDataValue {
  refreshUsers: (force?: boolean) => Promise<void>;
  refreshActionLog: () => Promise<void>;
  openCharDetail: (char: CharDetail, fromUser?: UserDetail, fromChar?: CharDetail, fromSection?: "scores" | "exceptions") => void;
  liveCharacters: CharDetail[];
  liveScores: LiveScore[];
  /** The users fetch, which every character and score comes from, is under way or failed. */
  usersLoading: boolean;
  usersError: boolean;
  activeToolSection: ToolSection | null;
  /** Sends, and waits for, any waiting delete that names one of these weeks (scoreWeek), before a score write for them. */
  flushScoreWeeks: (weeks: Iterable<string> | ((week: string) => boolean)) => Promise<void>;
}

export const AdminDataContext = createContext<AdminDataValue | null>(null);

export const useAdminData = () => {
  const ctx = useContext(AdminDataContext);
  if (!ctx) throw new Error("useAdminData must be used within AdminProvider");
  return ctx;
};

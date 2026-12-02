import type { ReactNode } from "react";

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

export type Section = "users" | "characters" | "scores" | "exceptions";

export interface DrawerState {
  isOpen: boolean;
  mode: "edit" | "create";
  section: Section;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  data: Record<string, any>;
}

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

interface ScoreEntry {
  _id?: string;
  date: string;
  score: number;
}

export interface Character {
  name: string;
  avatar: string;
  memberSince: string;
  graphColor: string;
  scores: ScoreEntry[];
}

export interface UserDoc {
  _id: string;
  graphColor: string;
  characters: Character[];
  username?: string | null;
  nickname?: string | null;
  avatarUrl?: string | null;
  joinedAt?: string | null;
  role?: "bee" | "member" | null;
}

export interface ArchivedCharacter {
  id: string;
  name: string;
  ownerId: string | null;
  memberSince: string | null;
  scoreCount: number;
  unlinkedAt: string;
  unlinkedBy: string | null;
  expiresAt: string;
  daysLeft: number;
}

/** An archived character with its owner's username ("" when the owner has no user record). */
export type ArchivedRow = ArchivedCharacter & { ownerName: string };

/** Which of the Characters tab's two views is showing. */
export type CharactersView = "active" | "archived";

export interface ExceptionDoc {
  _id: string;
  name: string;
  exception: string;
  [key: string]: unknown;
}

export type CharDetail = Character & {
  userId: string;
  scoreCount: number;
  participationRate: number;
};

export type UserDetail = UserDoc;

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

export type SortDir = "asc" | "desc";

export interface SortState {
  field: string;
  dir: SortDir;
}

export type DialogColorVariant = "red" | "primary" | "owner";

export type ModalPayload =
  | {
      variant: "confirm";
      title: ReactNode;
      description: string;
      onConfirm: () => void;
      /** Runs when the dialog is dismissed without confirming. */
      onCancel?: () => void;
      confirmLabel?: string;
      confirmDanger?: boolean;
      colorVariant?: DialogColorVariant;
      icon?: ReactNode;
    }
  | {
      variant: "sensitive";
      title: ReactNode;
      description: string;
      onConfirm: () => void;
      confirmWord?: string;
      colorVariant?: DialogColorVariant;
      icon?: ReactNode;
    };

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
// Derived / fetched shapes used internally

export type LiveUser = {
  id: string;
  graphColor: string;
  characterCount: number;
  username: string | null;
  nickname: string | null;
  role: string | null;
};

export type LiveScore = {
  _id?: string;
  character: string;
  userId: string;
  date: string;
  score: number;
};

export type PrevContext =
  | { type: "user"; userId: string; username: string | null }
  | { type: "char"; charName: string }
  | { type: "section"; section: "scores" | "exceptions" };

export type UserMemberData = {
  _id: string;
  username: string | null;
  nickname: string | null;
  role: string | null;
  joinedAt: string | null;
  /** 1-12. Only the month is stored — /birthday never asks for a day. */
  birthdayMonth: number | null;
  avatarUrl: string | null;
};

export type OwnerData = {
  _id: string;
  username: string | null;
  nickname: string | null;
  avatarUrl: string | null;
  joinedAt?: string | null;
  role?: string | null;
};

export type CharApiData = {
  level: number;
  characterImgURL: string;
  characterClassName?: string | null;
};

export type CharEdits = {
  memberSince: string;
  avatar: string;
  graphColor: string;
};

export type ScoreInlineEditState = {
  scoreId?: string;
  origDate: string;
  dateValue: string;
  scoreValue: string;
};

export type ScoreTabInlineEditState = {
  scoreId?: string;
  origCharacter: string;
  origDate: string;
  dateValue: string;
  scoreValue: string;
};

export type ExcInlineEditState = {
  id: string;
  name: string;
  exception: string;
};

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

export type ToolSection = "action-log" | "scanner" | "scheduled-tasks";

export type ActionLogCategory = "create" | "edit" | "delete" | "transfer" | "rename" | "finalize" | "scan";

export type ActionLogEntry = {
  id: string;
  timestamp: string;
  action: string;
  target: string;
  details?: string;
  category: ActionLogCategory;
  actorId?: string | null;
};

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
// Scanner

export type ScanResultEntry = {
  name: string;
  score: number;
  sandbag: boolean;
  isNaN: boolean;
  personalBest?: number;
  absent?: boolean;
};

// A main (the bracketed representative) Saku linked to a character during a scan.
export type LearnedMain = {
  id: string;
  key: string;
  name: string;
  raw: string;
  replaces: { key: string; name: string; source?: string } | null;
};

export type ScanConflict = {
  discordId: string;
  characters: string[];
  rows: { raw: string; score: number }[];
};

export type ScanCheck = {
  raw: string;
  name: string;
  discordId: string;
  score: number;
  main: string | null;
  reason: "high" | "low";
  best: number;
  average: number;
};

export type ScanMissing = {
  discordId: string;
  characters: string[];
  suggestion: {
    raw: string;
    display: string;
    main: string;
    character: string;
    score: number;
    by: "name" | "score";
  } | null;
};

export type ScanNotFound = { name: string; previouslyScanned?: boolean; suggestions?: string[] };

export type ScanImageResult = {
  week: string;
  success: ScanResultEntry[];
  notFound: ScanNotFound[];
  learned?: LearnedMain[];
  conflicts?: ScanConflict[];
  checks?: ScanCheck[];
  missing?: ScanMissing[];
  nanScores: { name: string }[];
  zeroScores: { name: string }[];
  absentScores: Array<{ name: string; score: number }>;
  totalSuccess: number;
  totalFailure: number;
  totalScanned: number;
};

export type FinalizeResult = {
  success: boolean;
  missedCharacters: string[];
  total: number;
  submitted: number;
  week: string;
  backupFilename?: string;
};

export type ScanImageFile = {
  file: File;
  preview: string;
  fingerprint: string;
};

export type ScanPhase = "idle" | "scanning" | "done";

export type ScanAnomaly = {
  name: string;
  score: number;
  previousScore?: number;
  reason?: string;
};

// What one image's scan reported beyond its scores. Kept per image so a rescan replaces only its own.
export type ScanImageExtras = {
  conflicts: ScanConflict[];
  checks: ScanCheck[];
  missing: ScanMissing[];
};

export type ScanAggregate = {
  success: ScanResultEntry[];
  notFound: ScanNotFound[];
  learned: (LearnedMain & { fingerprint: string })[];
  perImage: Record<string, ScanImageExtras>;
  nanScores: { name: string }[];
  zeroScores: { name: string }[];
  absentScores: ScanResultEntry[];
  totalSuccess: number;
  totalFailure: number;
  totalScanned: number;
  week: string;
  anomalies: ScanAnomaly[];
};

export type ScanTableSort = { field: "name" | "score" | "status"; dir: "asc" | "desc" } | null;

// The last completed scan, kept for later review
export type SavedScan = {
  result: ScanAggregate;
  duration: number | null;
};

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
// Scheduled tasks

export type ScheduledTask = {
  id: string;
  name: string;
  channelName: string;
  category: "reminder" | "mp";
  description: string;
  baseHour: number;
  days: number[];
  effectiveHour: number;
  effectiveMinute: number;
  nextRun: string | null;
  /** The zone the task runs in ("America/Toronto" or "UTC"); unset means the response's timeZone. */
  timeZone?: string;
};

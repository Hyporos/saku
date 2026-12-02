import { type Icon, IconAlertCircle, IconCalendar, IconCamera, IconChartBar, IconHistory, IconUser, IconUsers } from "../../components/icons";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  type ReactNode,
} from "react";
import { toggleAll, toggleSel, toggleSort } from "./utils";
import { useDataFetching } from "./hooks/useDataFetching";
import { useTabState } from "./hooks/useTabState";
import { useDetailState } from "./hooks/useDetailState";
import { useModals } from "./hooks/useModals";
import { useActionLog } from "./hooks/useActionLog";
import { useScheduledTasks } from "./hooks/useScheduledTasks";
import { useArchivedCharacters } from "./hooks/useArchivedCharacters";
import { useRouteSync, type BackTrailEntry } from "./hooks/useRouteSync";
import { useAdminMutations } from "./hooks/useAdminMutations";
import { useLeaveGuard } from "./hooks/useLeaveGuard";
import { AdminDataContext, type AdminDataValue } from "./dataContext";
import type {
  Section,
  DrawerState,
  UserDoc,
  ExceptionDoc,
  CharDetail,
  UserDetail,
  SortState,
  ModalPayload,
  LiveUser,
  LiveScore,
  PrevContext,
  UserMemberData,
  OwnerData,
  CharApiData,
  CharEdits,
  ScoreInlineEditState,
  ScoreTabInlineEditState,
  ExcInlineEditState,
  ToolSection,
  ActionLogEntry,
  ScheduledTask,
  ArchivedCharacter,
  ArchivedRow,
} from "./types";

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

type SetState<T> = React.Dispatch<React.SetStateAction<T>>;

interface AdminContextValue {
  // Navigation
  activeSection: Section;
  navigateToSection: (id: Section) => void;
  backTrail: BackTrailEntry[];
  backTargetLabel: string;
  goBackFromTrail: () => void;

  // Raw data from API
  userData: UserDoc[];
  usersLoading: boolean;
  /** The last fetch of users (and so characters and scores) failed */
  usersError: boolean;
  exceptionsData: ExceptionDoc[];
  exceptionsLoading: boolean;
  exceptionsError: boolean;

  // Derived flat views
  liveUsers: LiveUser[];
  liveCharacters: CharDetail[];
  liveScores: LiveScore[];

  // Users tab
  userSearch: string;
  setUserSearch: SetState<string>;
  userPage: number;
  setUserPage: SetState<number>;
  userSort: SortState | null;
  setUserSort: SetState<SortState | null>;
  filteredUsers: LiveUser[];
  pagedUsers: LiveUser[];
  userPageCount: number;
  selUsers: Set<string>;
  setSelUsers: SetState<Set<string>>;

  // Characters tab
  charSearch: string;
  setCharSearch: SetState<string>;
  charPage: number;
  setCharPage: SetState<number>;
  charSort: SortState | null;
  setCharSort: SetState<SortState | null>;
  filteredChars: CharDetail[];
  pagedChars: CharDetail[];
  charPageCount: number;
  selChars: Set<string>;
  setSelChars: SetState<Set<string>>;

  // Characters tab, Archived view (shares charSearch)
  archivedCharacters: ArchivedCharacter[];
  archivedLoading: boolean;
  archivedError: boolean;
  refreshArchived: () => Promise<void>;
  retryArchived: () => Promise<void>;
  archPage: number;
  setArchPage: SetState<number>;
  archSort: SortState | null;
  setArchSort: SetState<SortState | null>;
  filteredArchived: ArchivedRow[];
  pagedArchived: ArchivedRow[];
  archPageCount: number;
  restoreCharacter: (row: ArchivedRow) => void;

  // Scores tab
  scoreSearch: string;
  setScoreSearch: SetState<string>;
  scoreDateFilter: string;
  setScoreDateFilter: SetState<string>;
  scorePage: number;
  setScorePage: SetState<number>;
  scoreSort: SortState | null;
  setScoreSort: SetState<SortState | null>;
  filteredScores: LiveScore[];
  pagedScores: LiveScore[];
  scorePageCount: number;
  selScores: Set<string>;
  setSelScores: SetState<Set<string>>;
  scoreTabInlineEdit: ScoreTabInlineEditState | null;
  setScoreTabInlineEdit: SetState<ScoreTabInlineEditState | null>;

  // Exceptions tab
  excSearch: string;
  setExcSearch: SetState<string>;
  excPage: number;
  setExcPage: SetState<number>;
  excSort: SortState | null;
  setExcSort: SetState<SortState | null>;
  filteredExceptions: ExceptionDoc[];
  pagedExcs: ExceptionDoc[];
  excPageCount: number;
  selExcs: Set<string>;
  setSelExcs: SetState<Set<string>>;
  excInlineEdit: ExcInlineEditState | null;
  setExcInlineEdit: SetState<ExcInlineEditState | null>;

  // Detail drill-down
  charDetail: CharDetail | null;
  setCharDetail: SetState<CharDetail | null>;
  userDetail: UserDetail | null;
  setUserDetail: SetState<UserDetail | null>;
  prevContext: PrevContext | null;
  setPrevContext: SetState<PrevContext | null>;
  openCharDetail: (char: CharDetail, fromUser?: UserDetail, fromChar?: CharDetail, fromSection?: "scores" | "exceptions") => void;
  openUserDetail: (user: UserDetail) => void;

  // User detail
  userMemberData: UserMemberData | null;
  userDetailCharSort: SortState | null;
  setUserDetailCharSort: SetState<SortState | null>;
  selUserDetailChars: Set<string>;
  setSelUserDetailChars: SetState<Set<string>>;

  // Character detail — inline edits
  charEdits: CharEdits;
  setCharEdits: SetState<CharEdits>;
  /** A change on the open character not saved yet: the save bar shows, and leaving asks first. */
  charDirty: boolean;
  discardCharEdits: () => void;
  /** Runs a move off the page, asking first while the character has unsaved changes. */
  guardLeave: (leave: () => void) => void;

  // Character detail — score view
  detailScoreSort: SortState | null;
  setDetailScoreSort: SetState<SortState | null>;
  detailScorePage: number;
  setDetailScorePage: SetState<number>;
  detailDateFrom: string;
  setDetailDateFrom: SetState<string>;
  detailDateTo: string;
  setDetailDateTo: SetState<string>;
  charApiData: CharApiData | null;
  charApiDataFor: string;
  charApiLoading: boolean;
  charApiError: boolean;
  ownerData: OwnerData | null;
  scoreInlineEdit: ScoreInlineEditState | null;
  setScoreInlineEdit: SetState<ScoreInlineEditState | null>;
  selDetailScores: Set<string>;
  setSelDetailScores: SetState<Set<string>>;

  // Drawer
  drawer: DrawerState;
  setDrawer: SetState<DrawerState>;
  openCreate: (section: Section) => void;
  closeDrawer: () => void;
  updateField: (field: string, value: unknown) => void;
  handleSave: () => Promise<void>;

  // Warning modal
  modal: (ModalPayload & { isOpen: boolean }) | null;
  closeModal: () => void;
  confirm: (payload: ModalPayload) => void;

  // Transfer modal
  transferModal: { isOpen: boolean; char: CharDetail | null };
  setTransferModal: SetState<{ isOpen: boolean; char: CharDetail | null }>;
  transferToInput: string;
  setTransferToInput: SetState<string>;
  transferDeleteSource: boolean;
  setTransferDeleteSource: SetState<boolean>;
  closeTransferModal: () => void;
  transferCharacter: () => Promise<void>;

  // Rename modal
  renameModal: { isOpen: boolean; char: CharDetail | null };
  setRenameModal: SetState<{ isOpen: boolean; char: CharDetail | null }>;
  closeRenameModal: () => void;
  renameCharacter: (newName: string) => Promise<void>;

  // Unlink modal
  unlinkModal: { isOpen: boolean; char: CharDetail | null };
  setUnlinkModal: SetState<{ isOpen: boolean; char: CharDetail | null }>;
  unlinkDeleteSource: boolean;
  setUnlinkDeleteSource: SetState<boolean>;
  closeUnlinkModal: () => void;
  unlinkCharacter: () => Promise<void>;

  // Batch unlink modal
  batchUnlinkModal: { isOpen: boolean; target: "user-detail" | "characters-tab" };
  batchUnlinkDeleteSource: boolean;
  setBatchUnlinkDeleteSource: SetState<boolean>;
  openBatchUnlinkModal: (target: "user-detail" | "characters-tab") => void;
  closeBatchUnlinkModal: () => void;
  confirmBatchUnlink: () => Promise<void>;

  // Data refresh
  refreshUsers: (force?: boolean) => Promise<void>;
  refreshExceptions: (force?: boolean) => Promise<void>;
  refreshActionLog: () => Promise<void>;
  refreshAllData: () => Promise<void>;

  // Save actions
  saveCharacter: () => Promise<void>;

  // Delete / mutation actions
  deleteCharacter: (userId: string, name: string, label?: "unlink" | "delete") => void;
  deleteUser: (userId: string, username?: string | null) => void;
  deleteScore: (character: string, date: string, scoreId?: string) => void;
  deleteException: (id: string, name: string) => void;
  inlineSaveScore: () => Promise<void>;
  inlineSaveScoreTab: () => Promise<void>;
  inlineSaveException: () => Promise<void>;
  batchDeleteDetailScores: () => void;
  batchDeleteUserDetailChars: () => void;
  batchDeleteUsers: () => void;
  batchDeleteChars: () => void;
  batchDeleteScores: () => void;
  batchDeleteExcs: () => void;

  // Helpers
  toggleSel: (set: Set<string>, key: string, setter: SetState<Set<string>>) => void;
  toggleAll: (keys: string[], set: Set<string>, setter: SetState<Set<string>>) => void;
  toggleSort: (current: SortState | null, field: string, setter: (s: SortState | null) => void) => void;

  // Sidebar nav items
  navItems: Array<{ id: Section; label: string; icon: Icon }>;
  monitoringItems: Array<{ id: ToolSection; label: string; icon: Icon }>;
  toolItems: Array<{ id: ToolSection; label: string; icon: Icon }>;
  activeToolSection: ToolSection | null;
  navigateToToolSection: (id: ToolSection) => void;

  // Action log
  actionLog: ActionLogEntry[];
  actionLogLoading: boolean;
  actionLogError: boolean;
  clearActionLog: () => void;

  // Scheduled tasks
  scheduledTasks: ScheduledTask[];
  /** The IANA zone the bot's schedule times are in, or null before the first load */
  scheduledTasksTimeZone: string | null;
  scheduledTasksLoading: boolean;
  scheduledTasksError: boolean;
  refreshScheduledTasks: () => Promise<void>;
}

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

const AdminContext = createContext<AdminContextValue | null>(null);

// eslint-disable-next-line react-refresh/only-export-components
export const useAdminContext = () => {
  const ctx = useContext(AdminContext);
  if (!ctx) throw new Error("useAdminContext must be used within AdminProvider");
  return ctx;
};

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
// Navigation / sidebar constants (module-level — no component closure needed)

const navItems: Array<{ id: Section; label: string; icon: Icon }> = [
  { id: "users",      label: "Users",      icon: IconUsers },
  { id: "characters", label: "Characters", icon: IconUser },
  { id: "scores",     label: "Scores",     icon: IconChartBar },
  { id: "exceptions", label: "Exceptions", icon: IconAlertCircle },
];

const monitoringItems: Array<{ id: ToolSection; label: string; icon: Icon }> = [
  { id: "action-log",       label: "Action Log",       icon: IconHistory },
  { id: "scheduled-tasks", label: "Scheduled Tasks", icon: IconCalendar },
];

const toolItems: Array<{ id: ToolSection; label: string; icon: Icon }> = [
  { id: "scanner", label: "Culvert Scanner", icon: IconCamera },
];

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

export const AdminProvider = ({ children }: { children: ReactNode }) => {
  const fetched = useDataFetching();
  const { userData, usersLoading, refreshUsers, refreshExceptions, liveUsers, liveCharacters, liveScores, exceptionsData } = fetched;
  const archived = useArchivedCharacters();
  const { archivedCharacters, refreshArchived } = archived;
  const tabs = useTabState({ liveUsers, liveCharacters, liveScores, exceptionsData, archivedCharacters });
  const detail = useDetailState({ userData });
  const modals = useModals();
  const { actionLog, actionLogLoading, actionLogError, clearActionLog, refreshActionLog } = useActionLog();
  const scheduled = useScheduledTasks();
  const { refreshScheduledTasks } = scheduled;
  const route = useRouteSync({ userData, usersLoading, refreshActionLog, tabs, detail, setDrawer: modals.setDrawer });
  const { activeSection, activeToolSection, openCharDetail } = route;
  const mutations = useAdminMutations({ fetched, tabs, detail, modals, buildCharPath: route.buildCharPath, refreshArchived });
  const { charDetail, charDirty, discardCharEdits } = detail;
  const { confirm, closeModal } = modals;
  const guardLeave = useLeaveGuard({
    dirty: charDirty,
    owner: charDetail ? `${charDetail.userId}|${charDetail.name}` : "",
    discard: discardCharEdits,
    ask: (onLeave, onStay) =>
      confirm({
        variant: "confirm",
        colorVariant: "red",
        title: "Unsaved changes",
        description: "Discard them and leave this page?",
        confirmLabel: "Discard",
        onConfirm: () => { closeModal(); onLeave(); },
        onCancel: onStay,
      }),
  });

  // Load data when active section changes
  useEffect(() => {
    if (activeSection === "users" || activeSection === "characters" || activeSection === "scores") {
      refreshUsers(false);
    }
    if (activeSection === "exceptions") refreshExceptions(false);
  }, [activeSection, refreshUsers, refreshExceptions]);

  // Fetch everything once on mount (over the cached copy) so tab switches feel instant
  useEffect(() => {
    refreshUsers(false);
    refreshExceptions(false);
    refreshScheduledTasks();
    refreshArchived();
  }, [refreshUsers, refreshExceptions, refreshScheduledTasks, refreshArchived]);

  const refreshAllData = useCallback(async () => {
    await Promise.all([
      refreshUsers(),
      refreshExceptions(),
      refreshActionLog(),
      refreshScheduledTasks(),
      refreshArchived(),
    ]);
  }, [refreshUsers, refreshExceptions, refreshActionLog, refreshScheduledTasks, refreshArchived]);

  const value: AdminContextValue = {
    ...fetched,
    ...tabs,
    ...detail,
    ...modals,
    ...route,
    ...mutations,
    ...scheduled,
    ...archived,
    refreshActionLog, refreshAllData,
    guardLeave,
    // The side menu leaves a character page only after asking, while it has unsaved changes
    navigateToSection: (id) => guardLeave(() => route.navigateToSection(id)),
    navigateToToolSection: (id) => guardLeave(() => route.navigateToToolSection(id)),
    toggleSel, toggleAll, toggleSort,
    navItems, monitoringItems, toolItems,
    actionLog, actionLogLoading, actionLogError, clearActionLog,
  };

  // openCharDetail is rebuilt every render; the scanner gets a stable wrapper around the latest one
  const openCharDetailRef = useRef(openCharDetail);
  useLayoutEffect(() => {
    openCharDetailRef.current = openCharDetail;
  });
  const stableOpenCharDetail = useCallback<AdminDataValue["openCharDetail"]>(
    (...args) => openCharDetailRef.current(...args),
    []
  );

  const dataValue = useMemo<AdminDataValue>(
    () => ({
      refreshUsers, refreshActionLog, openCharDetail: stableOpenCharDetail,
      liveCharacters, liveScores, usersLoading, usersError: fetched.usersError,
      activeToolSection, flushScoreWeeks: mutations.flushScoreWeeks,
    }),
    [refreshUsers, refreshActionLog, stableOpenCharDetail, liveCharacters, liveScores, usersLoading, fetched.usersError, activeToolSection, mutations.flushScoreWeeks]
  );

  return (
    <AdminDataContext.Provider value={dataValue}>
      <AdminContext.Provider value={value}>{children}</AdminContext.Provider>
    </AdminDataContext.Provider>
  );
};

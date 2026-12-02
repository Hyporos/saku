import { SkeletonRows } from "../../../components/Skeleton";
import { IconCheck, IconClose, IconEye, IconHistory, IconTrash } from "../../../components/icons";
import { useState, useMemo, useEffect, useCallback } from "react";
import { cn } from "../../../lib/utils";
import DatePicker from "../../../components/DatePicker";
import Select from "../../../components/Select";
import DialogShell from "../../../components/DialogShell";
import Badge, { type BadgeProps } from "../../../components/Badge";
import { FilterSidebar, FilterTrigger } from "../components/FilterSidebar";
import { Pagination } from "../components/Pagination";
import { SectionHeader } from "../components/SectionHeader";
import { SortableHead } from "../components/SortableHead";
import { rowClass } from "../components/rows";
import { PhoneDot, PhoneLine, PhoneList, PhoneListHead, PhoneRow, TABLE_ONLY } from "../components/PhoneList";
import { SearchInput } from "../components/SearchInput";
import { EmptyState } from "../components/EmptyState";
import { ListPanel } from "../components/ListPanel";
import { SEARCH_BAR_RING } from "../components/SearchInput";
import { Button } from "../../../components/Button";
import { useAdminContext } from "../context";
import { useNotifications } from "../../../context/notifications";
import { useAuth } from "../../../context/auth";
import type { ActionLogCategory } from "../types";

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

const LOG_PAGE_SIZE = 10;

const LOG_SORT = [
  { label: "User", value: "actor" },
  { label: "Category", value: "category" },
  { label: "Action", value: "action" },
  { label: "Target", value: "target" },
  { label: "Date & Time (EST)", value: "timestamp" },
];

// The cells of the tables inside the details dialog sit closer to its edge than a panel's
const DETAIL_CELL = "px-4 md:px-4 py-2";

const CATEGORIES: ActionLogCategory[] = ["create", "edit", "delete", "transfer", "rename", "finalize", "scan"];

const CATEGORY_LABEL: Record<ActionLogCategory, string> = {
  create:   "Create",
  edit:     "Edit",
  delete:   "Delete",
  transfer: "Transfer",
  rename:   "Rename",
  finalize: "Finalize",
  scan:     "Scan",
};

// Badge variant per category
const CATEGORY_BADGE_VARIANT: Record<ActionLogCategory, BadgeProps["variant"]> = {
  create:   "green",
  edit:     "primary",
  delete:   "red",
  transfer: "primary",
  rename:   "primary",
  finalize: "green",
  scan:     "green",
};

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

const formatTimestamp = (iso: string): string => {
  const d = new Date(iso);
  return d.toLocaleString("en-US", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
};

type DetailRow = { label: string; oldValue: string | null; newValue: string };

const parseDetailRows = (details?: string): DetailRow[] => {
  if (!details) return [];

  return details
    .split("|")
    .map((part) => part.trim())
    .flatMap<DetailRow>((part) => {
      const renamed = part.match(/^Renamed from (.+) to (.+)$/i);
      if (renamed) {
        return [{ label: "Character Name", oldValue: renamed[1], newValue: renamed[2] }];
      }

      const updatedFromTo = part.match(/^(.+?) updated from (.+) to (.+)$/i);
      if (updatedFromTo) {
        return [{ label: updatedFromTo[1], oldValue: updatedFromTo[2], newValue: updatedFromTo[3] }];
      }

      const updatedTo = part.match(/^(.+?) updated to (.+)$/i);
      if (updatedTo) {
        return [{ label: updatedTo[1], oldValue: "—", newValue: updatedTo[2] }];
      }

      const keyValue = part.match(/^([^:]+):\s*(.+)$/);
      if (keyValue) {
        return [{ label: keyValue[1].trim(), oldValue: null, newValue: keyValue[2].trim() }];
      }

      return [];
    });
};

// Returns the free-text summary prefix of a details string (text before any parseable segments).
// If the first segment is itself parseable (key:value, updated-from, etc.), returns null.
const extractDetailSummary = (details?: string | null): string | null => {
  if (!details) return null;
  const firstSegment = details.split("|")[0].trim();
  if (!firstSegment) return null;
  if (/^([^:]+):\s*(.+)$/.test(firstSegment)) return null;
  if (/updated from|updated to|Renamed from/i.test(firstSegment)) return null;
  return firstSegment;
};

// Parses scan action log detail segments into { name, score, status } rows
const parseScanEntries = (details?: string): { name: string; score: string; status: string }[] => {
  if (!details) return [];
  return details.split("|").map(part => part.trim()).flatMap(part => {
    // Pattern: "CharName (Type): value"
    const withStatus = part.match(/^(.+?)\s+\(([^)]+)\):\s*(.+)$/);
    if (withStatus) {
      const [, name, type, rawScore] = withStatus;
      const scoreType = type.toLowerCase();
      let status = type;
      let score = rawScore;
      if (scoreType === "score anomaly") {
        // "12345 above previous 67890" → score is just the first number
        const numMatch = rawScore.match(/^([\d,]+)/);
        score = numMatch ? Number(numMatch[1].replace(/,/g, "")).toLocaleString() : rawScore;
        status = "Anomaly";
      } else if (scoreType === "not found") {
        status = "Not Found";
      } else if (scoreType === "sandbag") {
        status = "Sandbag";
      } else if (scoreType === "zero score") {
        status = "Zero";
      }
      const numericScore = Number(rawScore.replace(/,/g, ""));
      if (!isNaN(numericScore) && scoreType !== "score anomaly") {
        score = numericScore.toLocaleString();
      }
      return [{ name: name.trim(), score, status }];
    }
    // Plain: "CharName: score"
    const plain = part.match(/^(.+?):\s*(.+)$/);
    if (plain) {
      const numericScore = Number(plain[2].replace(/,/g, ""));
      const score = !isNaN(numericScore) ? numericScore.toLocaleString() : plain[2];
      return [{ name: plain[1].trim(), score, status: "ok" }];
    }
    return [];
  });
};

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

export const ActionLogTab = () => {
  const { actionLog, actionLogLoading, actionLogError, refreshActionLog, clearActionLog, confirm, closeModal, liveUsers } = useAdminContext();
  const { notify } = useNotifications();
  const { user } = useAuth();
  const isOwner = !!user?.isOwner;
  const [search, setSearch] = useState("");
  const [actorFilter, setActorFilter] = useState<string | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<ActionLogCategory | null>(null);
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [sort, setSort] = useState<{ field: string; dir: "asc" | "desc" } | null>({ field: "timestamp", dir: "desc" });
  const [page, setPage] = useState(1);
  const [selectedEntry, setSelectedEntry] = useState<(typeof actionLog)[number] | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const openDetails = (entry: (typeof actionLog)[number]) => {
    setSelectedEntry(entry);
    setDetailsOpen(true);
  };

  // The entry stays set while the dialog fades out
  const closeDetails = () => setDetailsOpen(false);

  const toggleSort = (field: string) => {
    setSort((current) => {
      if (current?.field === field) {
        if (current.dir === "asc") return { field, dir: "desc" };
        return null;
      }
      return { field, dir: "asc" };
    });
    setPage(1);
  };

  const resolveActorName = useCallback(
    (actorId?: string | null): string => {
      if (!actorId) return "Unknown";
      if (user?.id === actorId && user?.username) return user.username;
      const found = liveUsers.find((u) => u.id === actorId);
      return found?.username ?? found?.nickname ?? actorId;
    },
    [liveUsers, user]
  );

  const actorOptions = useMemo(() => {
    const actorMap = new Map<string, string>();

    // Seed the logged-in user first — the owner has no DB entry so they won't
    // appear in liveUsers and would otherwise fall back to showing a raw ID.
    if (user?.id && user?.username) {
      actorMap.set(user.id, user.username);
    }

    // Anyone who has acted gets a name too (the owner is not a bee in the guild data)
    const actorIds = new Set(actionLog.map((entry) => entry.actorId));
    liveUsers
      .filter((u) => u.role === "bee" || actorIds.has(u.id))
      .forEach((u) => actorMap.set(u.id, (u.username ?? u.id).trim()));

    actionLog.forEach((entry) => {
      if (entry.actorId && !actorMap.has(entry.actorId)) {
        actorMap.set(entry.actorId, entry.actorId);
      }
    });

    return [
      { value: "all", label: "All Users" },
      ...[...actorMap.entries()]
        .sort((a, b) => a[1].localeCompare(b[1]))
        .map(([id, name]) => ({ value: id, label: name })),
    ];
  }, [actionLog, liveUsers, user]);

  const filtered = useMemo(() => {
    const next = actionLog.filter((entry) => {
      if (actorFilter) {
        if (entry.actorId !== actorFilter) return false;
      }
      if (categoryFilter && entry.category !== categoryFilter) return false;
      if (dateFrom || dateTo) {
        const ts = new Date(entry.timestamp).valueOf();
        // Both ends in local time, like the timestamps shown (a bare "YYYY-MM-DD" would parse as UTC)
        if (dateFrom && ts < new Date(dateFrom + "T00:00:00").valueOf()) return false;
        if (dateTo && ts > new Date(dateTo + "T23:59:59.999").valueOf()) return false;
      }
      if (search) {
        const q = search.toLowerCase();
        const actorName = resolveActorName(entry.actorId);
        return (
          actorName.toLowerCase().includes(q) ||
          entry.action.toLowerCase().includes(q) ||
          entry.target.toLowerCase().includes(q) ||
          (entry.details ?? "").toLowerCase().includes(q)
        );
      }
      return true;
    });

    if (!sort) return next;
    const dir = sort.dir === "asc" ? 1 : -1;
    return [...next].sort((a, b) => {
      if (sort.field === "actor") {
        return dir * resolveActorName(a.actorId).localeCompare(resolveActorName(b.actorId));
      }
      if (sort.field === "category") {
        return dir * a.category.localeCompare(b.category);
      }
      if (sort.field === "action") {
        return dir * a.action.localeCompare(b.action);
      }
      if (sort.field === "target") {
        return dir * a.target.localeCompare(b.target);
      }
      if (sort.field === "timestamp") {
        return dir * (new Date(a.timestamp).valueOf() - new Date(b.timestamp).valueOf());
      }
      return 0;
    });
  }, [actionLog, search, actorFilter, categoryFilter, dateFrom, dateTo, sort, resolveActorName]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / LOG_PAGE_SIZE));
  const paged = filtered.slice((page - 1) * LOG_PAGE_SIZE, page * LOG_PAGE_SIZE);

  useEffect(() => {
    if (page > pageCount) setPage(pageCount);
  }, [page, pageCount]);

  const categoryOptions = [
    { value: "all", label: "All Actions" },
    ...CATEGORIES.map((cat) => ({ value: cat, label: CATEGORY_LABEL[cat] })),
  ];

  const resetPage = (cb: () => void) => { cb(); setPage(1); };

  const handleClear = () =>
    confirm({
      variant: "confirm",
      colorVariant: "owner",
      title: "Clear action log",
      description: "This will remove all entries from the action log.",
      confirmLabel: "Clear",
      onConfirm: async () => {
        try {
          await clearActionLog();
          notify("success", "Action log cleared");
          closeModal();
        } catch (e) {
          const ax = e as import("axios").AxiosError<{ error?: string }>;
          notify("error", ax?.response?.data?.error ?? "Failed to clear action log");
          closeModal();
        }
      },
    });

  const shouldHideDetailSummary = (entry: (typeof actionLog)[number]) => {
    if (!entry?.details) return false;
    if (entry.action === "Edit Score") return true;
    if (entry.action === "Transfer Character") return true;
    if (entry.action === "Edit Exception") return true;
    if (entry.action === "Create Score") return true;
    if (entry.action === "Create Exception") return true;
    if (entry.action === "Rename Character") return true;
    if (entry.action === "Link Character") return true;
    if (entry.action !== "Edit Character") return false;
    return /Member Since updated from|Graph Color updated from/i.test(entry.details);
  };

  // Hide the "Changes Made" rows for actions that only need a plain summary statement
  const shouldHideChanges = (entry: (typeof actionLog)[number]) => {
    return entry.action === "Unlink Character";
  };

  // The eye that opens an entry's details, or a dash for an entry that has none
  const detailsButton = (entry: (typeof actionLog)[number]) =>
    entry.action === "Delete User" || (entry.action === "Unlink Character" && !entry.details) ? (
      <span className="text-tertiary/50 leading-none select-none" style={{ fontSize: 14, lineHeight: 1 }}>—</span>
    ) : (
      <Button
        variant="inline"
        onClick={() => openDetails(entry)}
        aria-label="View details"
        icon={<IconEye size="row" />}
        className="text-tertiary-icon hover:text-accent focus-visible:ring-accent/50 leading-none"
      />
    );

  return (
    <>
    <ListPanel
      header={
        <SectionHeader
          title="Action Log"
          count={filtered.length}
          loading={actionLogLoading}
          canCreate={false}
          extra={
            isOwner && (
              <Button
                variant="owner"
                size="mobile"
                onClick={handleClear}
                disabled={actionLog.length === 0}
                className="md:h-[30px] md:w-auto md:px-3"
                icon={<IconTrash size="button" />}
              >
                <span className="max-md:sr-only">Clear Log</span>
              </Button>
            )
          }
        />
      }
      loading={actionLogLoading}
      error={actionLogError}
      onRetry={refreshActionLog}
      isEmpty={paged.length === 0}
      empty={
        <EmptyState
          icon={<IconHistory size="state" />}
          message={actionLog.length === 0 ? "No actions recorded yet." : "No entries match your filters"}
        />
      }
      pagination={
        <Pagination
          page={page}
          total={filtered.length}
          pageCount={pageCount}
          onPrev={() => setPage((p) => p - 1)}
          onNext={() => setPage((p) => p + 1)}
        />
      }
      filterBar={
        <>
      <div className={cn("md:hidden flex items-center gap-3 px-4 h-16 border-b border-tertiary/[6%] flex-shrink-0", SEARCH_BAR_RING)}>
        <SearchInput
          value={search}
          onChange={(v) => resetPage(() => setSearch(v))}
          placeholder="Filter by action, target, or details..."
          inputClassName="flex-1"
        />
        <FilterTrigger onClick={() => setFiltersOpen(true)} hasActiveFilters={!!(actorFilter || categoryFilter || dateFrom || dateTo)} />
      </div>
      <div className={cn("hidden md:flex flex-wrap items-center gap-3 px-6 py-3 md:h-16 border-b border-tertiary/[6%] flex-shrink-0", SEARCH_BAR_RING)}>
        <SearchInput
          value={search}
          onChange={(v) => resetPage(() => setSearch(v))}
          placeholder="Filter by action, target, or details..."
          inputClassName="flex-1 min-w-[120px]"
        />
        <Select
          variant="plain"
          align="right"
          label="User"
          options={actorOptions}
          value={actorFilter ?? "all"}
          onChange={(v) => resetPage(() => setActorFilter(v === "all" ? null : v))}
          className="w-[115px] flex-shrink-0"
          compact
          subtle
        />
        <Select
          variant="plain"
          align="right"
          label="Category"
          options={categoryOptions}
          value={categoryFilter ?? "all"}
          onChange={(v) => resetPage(() => setCategoryFilter(v === "all" ? null : (v as ActionLogCategory)))}
          className="w-[115px] flex-shrink-0"
          compact
          subtle
        />
        <DatePicker
          mode="range"
          from={dateFrom}
          to={dateTo}
          onRangeChange={(f, t) => resetPage(() => { setDateFrom(f); setDateTo(t); })}
          placeholder="Date Range"
          align="right"
          subtle
          compact
          clearable
          className="flex-shrink-0"
        />
      </div>
        </>
      }
    >
          <table className={cn("w-full table-auto min-w-[700px]", TABLE_ONLY)}>
            <SortableHead
              theadClassName="sticky top-0 bg-panel z-sticky"
              cols={[
                { label: "User",                field: "actor"     },
                { label: "Category",            field: "category"  },
                { label: "Action",              field: "action"    },
                { label: "Target",              field: "target"    },
                { label: "Date & Time (EST)",   field: "timestamp" },
              ]}
              sort={sort}
              onSort={toggleSort}
            />
            <tbody>
              {actionLogLoading ? <SkeletonRows actions widths={[4.5, 4, 6, 5, 7]} cellClassName="py-[18px]" /> : paged.map((entry) => {
                const dateTime = formatTimestamp(entry.timestamp);
                return (
                  <tr key={entry.id} className={rowClass()}>
                    <td className="px-4 md:px-6 py-4 align-middle">
                      <span className="text-sm text-white">{resolveActorName(entry.actorId)}</span>
                    </td>
                    <td className="px-4 md:px-6 py-4 align-middle">
                      <Badge variant={CATEGORY_BADGE_VARIANT[entry.category]}>
                        {CATEGORY_LABEL[entry.category]}
                      </Badge>
                    </td>
                    <td className="px-4 md:px-6 py-4 align-middle">
                      <span className="text-sm text-white">{entry.action}</span>
                    </td>
                    <td className="px-4 md:px-6 py-4 align-middle overflow-hidden">
                      <span className="text-sm text-tertiary truncate block">{entry.target}</span>
                    </td>
                    <td className="px-4 md:px-6 py-4 align-middle">
                      <span className="text-xs text-tertiary/50 tabular-nums">{dateTime}</span>
                    </td>
                    <td className="px-4 md:px-6 py-4 align-middle">
                      <div className="flex items-center justify-center w-[14px] ml-auto">
                        {detailsButton(entry)}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <PhoneList
            head={
              <PhoneListHead
                sortOptions={LOG_SORT}
                sort={sort}
                onSort={(next) => { setSort(next); setPage(1); }}
              />
            }
            loading={actionLogLoading}
            loadingLines={2}
            loadingLineHeights={["h-[22px]", "h-4"]}
          >
            {paged.map((entry) => (
              <PhoneRow
                key={entry.id}
                actions={<div className="flex items-center justify-center w-[14px]">{detailsButton(entry)}</div>}
              >
                <span className="text-sm text-white truncate">{resolveActorName(entry.actorId)}</span>
                <PhoneLine>
                  <Badge variant={CATEGORY_BADGE_VARIANT[entry.category]}>{CATEGORY_LABEL[entry.category]}</Badge>
                  <span className="text-tertiary">{entry.action}</span>
                  <PhoneDot />
                  <span className="truncate min-w-0">{entry.target}</span>
                </PhoneLine>
                <PhoneLine className="tabular-nums">{formatTimestamp(entry.timestamp)}</PhoneLine>
              </PhoneRow>
            ))}
          </PhoneList>
    </ListPanel>

      {selectedEntry && (
            <DialogShell
              open={detailsOpen}
              onClose={closeDetails}
              className="p-6 pb-9 md:pb-6 md:w-[560px] md:max-w-[92vw]"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <Badge variant={CATEGORY_BADGE_VARIANT[selectedEntry.category]}>
                      {CATEGORY_LABEL[selectedEntry.category]}
                    </Badge>
                    <h3 className="text-lg font-medium">{selectedEntry.action}</h3>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-5 gap-y-0.5 mt-1.5">
                    <p className="text-sm text-tertiary/50">User: <span className="text-white/40">{resolveActorName(selectedEntry.actorId)}</span></p>
                    <p className="text-sm text-tertiary/50">Target: <span className="text-white/40">{selectedEntry.target}</span></p>
                  </div>
                </div>
                <Button variant="tertiary" size="mobile" onClick={closeDetails} aria-label="Close">
                  <IconClose size="nav" />
                </Button>
              </div>

              {(() => {
                const displaySummary = extractDetailSummary(selectedEntry.details);
                return !shouldHideDetailSummary(selectedEntry) && displaySummary ? (
                  <div className="mt-5 rounded-panel border border-tertiary/[8%] overflow-hidden">
                    <div className="px-4 py-2.5 bg-background/40 border-b border-tertiary/[8%]">
                      <p className="text-xs text-tertiary uppercase tracking-wide font-medium">Detail Summary</p>
                    </div>
                    <div className="px-4 py-3">
                      <p className="text-sm text-white/90">{displaySummary}</p>
                    </div>
                  </div>
                ) : null;
              })()}

              {selectedEntry.category === "scan" && parseScanEntries(selectedEntry.details).length > 0 && (
                <div className="mt-4 rounded-panel border border-tertiary/[8%] overflow-hidden">
                  <div className="px-4 py-2.5 bg-background/40 border-b border-tertiary/[8%]">
                    <p className="text-xs text-tertiary uppercase tracking-wide font-medium">Scan Results</p>
                  </div>
                  <div className="max-h-[280px] overflow-y-auto">
                    <table className="w-full text-sm table-fixed">
                      <SortableHead
                        theadClassName="sticky top-0 bg-panel"
                        trClassName="border-t-0"
                        actionsColumn={false}
                        cols={[
                          { label: "Character", className: DETAIL_CELL },
                          { label: "Score",     className: cn(DETAIL_CELL, "w-28") },
                          { label: "Status",    className: cn(DETAIL_CELL, "w-24") },
                        ]}
                      />
                      <tbody>
                        {parseScanEntries(selectedEntry.details).map((row, idx) => (
                          <tr key={idx} className="border-t border-tertiary/[6%]">
                            <td className="px-4 py-2.5 text-sm text-white">{row.name}</td>
                            <td className="px-4 py-2.5 text-sm tabular-nums text-white">{row.score}</td>
                            <td className="px-4 py-2.5 text-xs">
                              {row.status === "ok" ? (
                                <IconCheck size="button" className="inline text-success" />
                              ) : row.status === "Anomaly" ? (
                                <span className="text-warn">Anomaly</span>
                              ) : row.status === "Sandbag" ? (
                                <span className="text-warn-yellow">Sandbag</span>
                              ) : row.status === "Zero" ? (
                                <span className="text-tertiary/50">Zero</span>
                              ) : row.status === "Not Found" ? (
                                <span className="text-danger-text">Not Found</span>
                              ) : (
                                <span className="text-tertiary/50">{row.status}</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {selectedEntry.category !== "scan" && parseDetailRows(selectedEntry.details).length > 0 && !shouldHideChanges(selectedEntry) && (
                <div className="mt-4 rounded-panel border border-tertiary/[8%] overflow-hidden">
                  <div className="px-4 py-2.5 bg-background/40 border-b border-tertiary/[8%]">
                    <p className="text-xs text-tertiary uppercase tracking-wide font-medium">Changes Made</p>
                  </div>
                  <div className="max-h-[280px] overflow-y-auto divide-y divide-tertiary/[8%]">
                    {parseDetailRows(selectedEntry.details).map((row, idx) => (
                      row.oldValue === null ? (
                        <div key={`${row.label}-${idx}`} className="px-4 py-3 grid grid-cols-1 sm:grid-cols-[1fr_2fr] gap-1 sm:gap-3 items-start">
                          <p className="text-sm text-white">{row.label}</p>
                          <p className="text-sm text-success break-words">{row.newValue}</p>
                        </div>
                      ) : (
                        <div key={`${row.label}-${idx}`} className="px-4 py-3 grid grid-cols-1 sm:grid-cols-[1fr_1fr_1fr] gap-1 sm:gap-3 items-start">
                          <p className="text-sm text-tertiary">{row.label}</p>
                          <p className="text-sm text-danger-text break-words">{row.oldValue}</p>
                          <p className="text-sm text-success break-words">{row.newValue}</p>
                        </div>
                      )
                    ))}
                  </div>
                </div>
              )}
            </DialogShell>
      )}
    <FilterSidebar isOpen={filtersOpen} onClose={() => setFiltersOpen(false)} hasActiveFilters={!!(actorFilter || categoryFilter || dateFrom || dateTo)} onClear={() => resetPage(() => { setActorFilter(null); setCategoryFilter(null); setDateFrom(""); setDateTo(""); })}>
      <div className="flex flex-col gap-1.5">
        <label className="text-xs text-tertiary-heading uppercase tracking-wide font-medium">User</label>
        <Select
          variant="plain"
          label="User"
          options={actorOptions}
          value={actorFilter ?? "all"}
          onChange={(v) => resetPage(() => setActorFilter(v === "all" ? null : v))}
          subtle
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <label className="text-xs text-tertiary-heading uppercase tracking-wide font-medium">Category</label>
        <Select
          variant="plain"
          label="Category"
          options={categoryOptions}
          value={categoryFilter ?? "all"}
          onChange={(v) => resetPage(() => setCategoryFilter(v === "all" ? null : (v as ActionLogCategory)))}
          subtle
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <label className="text-xs text-tertiary-heading uppercase tracking-wide font-medium">Date Range</label>
        <DatePicker
          mode="range"
          from={dateFrom}
          to={dateTo}
          onRangeChange={(f, t) => resetPage(() => { setDateFrom(f); setDateTo(t); })}
          placeholder="All Dates"
          subtle
          clearable
          align="right"
        />
      </div>
    </FilterSidebar>
    </>
  );
};

// TODO: make so all members are listed as users, probably remove the Delete User from deleting characters.
// TODO: implement culvertping, export, backup system,
// TODO: maybe owner tab that shows all commands and stuff, lets you reload from here too etc.
// todo: action log differ pamel vs command. make admin buttons purple
// todo: Make sure that the scan bot command also logs this the same way. Same with the finalize command from the bot. Also, druu should always be excempt from scan results and finalization
// todo: fix lightbox arrow look

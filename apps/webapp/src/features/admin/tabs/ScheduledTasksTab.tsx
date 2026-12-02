import { SkeletonRows } from "../../../components/Skeleton";
import { IconCalendar } from "../../../components/icons";
import { useState } from "react";
import { Pagination } from "../components/Pagination";
import { SectionHeader } from "../components/SectionHeader";
import { SortableHead } from "../components/SortableHead";
import { rowClass } from "../components/rows";
import { SearchInput } from "../components/SearchInput";
import { EmptyState } from "../components/EmptyState";
import { ListPanel } from "../components/ListPanel";
import { useAdminContext } from "../context";
import { zoneLabel } from "../utils";
import { cn } from "../../../lib/utils";
import { displaySchedule, zoneNote, zoneTag } from "../scheduleZone";
import { ResetTag } from "../components/ResetTag";
import { PhoneDot, PhoneLine, PhoneList, PhoneListHead, PhoneRow, TABLE_ONLY } from "../components/PhoneList";

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const PAGE_SIZE = 7;

const TASK_SORT = [
  { label: "Job", value: "name" },
  { label: "Channel", value: "channelName" },
  { label: "Schedule", value: "effectiveHour" },
  { label: "Next Run", value: "nextRun" },
];

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

/** A readable schedule, in the tab's zone's wall-clock time (displaySchedule moves a task in another zone). */
const formatSchedule = (effectiveHour: number, effectiveMinute: number, days: number[]): string => {
  const h = effectiveHour % 12 || 12;
  const m = effectiveMinute > 0 ? `:${String(effectiveMinute).padStart(2, "0")}` : ":00";
  const period = effectiveHour >= 12 ? "PM" : "AM";
  const time = `${h}${m} ${period}`;
  if (days.length === 0) return `Daily at ${time}`;
  if (days.length === 1) return `Every ${DAY_NAMES[days[0]]} at ${time}`;
  return `${days.map((d) => DAY_NAMES[d]).join(", ")} at ${time}`;
};

// In the bot's zone too, so both columns read in the one zone the tab names
const formatNextRun = (iso: string | null, timeZone: string | null): string => {
  if (!iso) return "—";
  const options: Intl.DateTimeFormatOptions = { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" };
  try {
    return new Date(iso).toLocaleString(undefined, { ...options, timeZone: timeZone ?? undefined });
  } catch {
    return new Date(iso).toLocaleString(undefined, options);
  }
};

/** Returns a friendly relative time string, e.g. "in 3h" or "tomorrow". */
const timeUntil = (iso: string | null): string => {
  if (!iso) return "";
  const diff = new Date(iso).getTime() - Date.now();
  if (diff < 0) return "";
  const h = Math.floor(diff / 3_600_000);
  if (h < 1) return "< 1 hr";
  if (h < 24) return `in ${h}h`;
  const d = Math.floor(h / 24);
  return d === 1 ? "tomorrow" : `in ${d}d`;
};

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

export const ScheduledTasksTab = () => {
  const {
    scheduledTasks: tasks,
    scheduledTasksTimeZone: timeZone,
    scheduledTasksLoading: loading,
    scheduledTasksError,
    refreshScheduledTasks,
  } = useAdminContext();

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<{ field: string; dir: "asc" | "desc" } | null>(null);

  // ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
  // Render

  const filteredTasks = search
    ? tasks.filter(
        (t) =>
          t.name.toLowerCase().includes(search.toLowerCase()) ||
          t.channelName.toLowerCase().includes(search.toLowerCase()) ||
          t.description.toLowerCase().includes(search.toLowerCase())
      )
    : tasks;
  const sortedTasks = sort
    ? [...filteredTasks].sort((a, b) => {
        let cmp = 0;
        if (sort.field === "name") cmp = a.name.localeCompare(b.name);
        else if (sort.field === "channelName") cmp = a.channelName.localeCompare(b.channelName);
        else if (sort.field === "effectiveHour") {
          const sa = displaySchedule(a, timeZone);
          const sb = displaySchedule(b, timeZone);
          cmp = sa.hour * 60 + sa.minute - (sb.hour * 60 + sb.minute);
        }
        else if (sort.field === "nextRun") {
          const ta = a.nextRun ? new Date(a.nextRun).getTime() : Infinity;
          const tb = b.nextRun ? new Date(b.nextRun).getTime() : Infinity;
          cmp = ta - tb;
        }
        return sort.dir === "asc" ? cmp : -cmp;
      })
    : filteredTasks;
  const pageCount = Math.ceil(filteredTasks.length / PAGE_SIZE);
  const pagedTasks = sortedTasks.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  // The schedule in words, with the Reset tag beside it when its time moves with the seasons
  const schedule = (task: (typeof tasks)[number]) => {
    const shown = displaySchedule(task, timeZone);
    const text = formatSchedule(shown.hour, shown.minute, shown.days);
    const note = zoneNote(task, timeZone);
    const tag = zoneTag(task, timeZone);
    return note && tag ? <ResetTag label={tag} note={note}>{text}</ResetTag> : text;
  };

  const handleSort = (field: string) => {
    setSort((prev) => {
      if (!prev || prev.field !== field) return { field, dir: "asc" };
      if (prev.dir === "asc") return { field, dir: "desc" };
      return null;
    });
    setPage(1);
  };


  return (
    <ListPanel
      header={
        <SectionHeader
          title="Scheduled Tasks"
          count={filteredTasks.length}
          loading={loading}
          canCreate={false}
        />
      }
      filter={
        <>
          <SearchInput
            value={search}
            onChange={(v) => { setSearch(v); setPage(1); }}
            placeholder="Filter by name, channel, or description..."
            inputClassName="flex-1 min-w-[120px]"
          />
          {timeZone && <span className="shrink-0 text-xs text-tertiary/50">Times are {zoneLabel(timeZone)}</span>}
        </>
      }
      loading={loading && tasks.length === 0}
      error={scheduledTasksError}
      onRetry={refreshScheduledTasks}
      isEmpty={filteredTasks.length === 0}
      empty={
        <EmptyState
          icon={<IconCalendar size="state" />}
          message={search ? `No tasks matching "${search}"` : "No scheduled tasks found"}
        />
      }
      pagination={
        <Pagination
          page={page}
          total={filteredTasks.length}
          pageCount={pageCount}
          onPrev={() => setPage((p) => p - 1)}
          onNext={() => setPage((p) => p + 1)}
        />
      }
    >
          <table className={cn("w-full text-sm min-w-[600px]", TABLE_ONLY)}>
            <SortableHead
              theadClassName="sticky top-0 bg-panel z-sticky"
              actionsColumn={false}
              cols={[
                { label: "Job",      field: "name"          },
                { label: "Channel",  field: "channelName",   className: "w-[190px]" },
                { label: "Schedule", field: "effectiveHour", className: "w-[225px]" },
                { label: "Next Run", field: "nextRun",       className: "w-[225px]" },
              ]}
              sort={sort}
              onSort={handleSort}
            />
            <tbody>
              {loading && tasks.length === 0 ? <SkeletonRows widths={[[7, 14], 5, [6, 0], [7, 3]]} /> : pagedTasks.map((task) => {
                return (
                  <tr key={task.id} className={rowClass()}>
                    <td className="px-4 md:px-6 py-4 align-top">
                      <p className="text-white/90 font-medium leading-snug">{task.name}</p>
                      <p className="hidden md:block text-xs text-tertiary-heading mt-1 max-w-sm leading-relaxed">
                        {task.description}
                      </p>
                    </td>
                    <td className="px-4 md:px-6 py-4 align-top">
                      <span className="text-sm text-tertiary font-mono">
                        #{task.channelName}
                      </span>
                    </td>
                    <td className="px-4 md:px-6 py-4 align-top">
                      <div className="text-sm text-tertiary">{schedule(task)}</div>
                    </td>
                    <td className="px-4 md:px-6 py-4 align-top">
                      <p className="text-sm text-tertiary">{formatNextRun(task.nextRun, timeZone)}</p>
                      <p className="text-xs text-tertiary-heading mt-0.5">{timeUntil(task.nextRun)}</p>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <PhoneList
            head={
              <PhoneListHead
                sortOptions={TASK_SORT}
                sort={sort}
                onSort={(next) => { setSort(next); setPage(1); }}
              />
            }
            loading={loading && tasks.length === 0}
            loadingLines={2}
          >
            {pagedTasks.map((task) => (
              <PhoneRow key={task.id}>
                <span className="text-sm text-white/90 font-medium">{task.name}</span>
                <div className="text-xs text-tertiary">{schedule(task)}</div>
                <PhoneLine>
                  <span className="font-mono">#{task.channelName}</span>
                  <PhoneDot />
                  <span>{formatNextRun(task.nextRun, timeZone)}</span>
                  {task.nextRun && timeUntil(task.nextRun) && (
                    <>
                      <PhoneDot />
                      <span>{timeUntil(task.nextRun)}</span>
                    </>
                  )}
                </PhoneLine>
              </PhoneRow>
            ))}
          </PhoneList>
    </ListPanel>
  );
};

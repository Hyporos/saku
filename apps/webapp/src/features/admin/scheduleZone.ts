import { zoneLabel } from "./utils";

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
// A task runs in its own zone (timeZone on the task, the tab's zone when unset). The tab shows every
// time in its one zone, so a task in another zone has its wall-clock time moved into the tab's zone,
// at the offset in force on its next run (an hour apart between summer and winter).

const WEEK_MINUTES = 7 * 24 * 60;

export interface ZonedTask {
  days: number[];
  effectiveHour: number;
  effectiveMinute?: number;
  nextRun: string | null;
  timeZone?: string;
}

export interface DisplaySchedule {
  days: number[];
  hour: number;
  minute: number;
}

/** Minutes since the epoch of an instant's wall-clock time in a zone. */
const wallMinutes = (instant: Date, timeZone: string): number => {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
  }).formatToParts(instant);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  return Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute")) / 60_000;
};

/** True when the task carries a zone of its own that is not the tab's. */
export const hasOwnZone = (task: ZonedTask, tabZone: string | null): boolean =>
  !!task.timeZone && !!tabZone && task.timeZone !== tabZone;

/** The task's days and time as read in the tab's zone. */
export const displaySchedule = (task: ZonedTask, tabZone: string | null, now: Date = new Date()): DisplaySchedule => {
  const minute = task.effectiveMinute ?? 0;
  if (!hasOwnZone(task, tabZone)) return { days: task.days, hour: task.effectiveHour, minute };

  const at = task.nextRun ? new Date(task.nextRun) : now;
  const offset = wallMinutes(at, tabZone as string) - wallMinutes(at, task.timeZone as string);
  const base = task.effectiveHour * 60 + minute + offset;

  if (task.days.length === 0) {
    const m = ((base % 1440) + 1440) % 1440;
    return { days: [], hour: Math.floor(m / 60), minute: m % 60 };
  }
  let shifted = { hour: 0, minute: 0 };
  const days = task.days
    .map((d) => {
      const m = (((d * 1440 + base) % WEEK_MINUTES) + WEEK_MINUTES) % WEEK_MINUTES;
      shifted = { hour: Math.floor((m % 1440) / 60), minute: m % 60 };
      return Math.floor(m / 1440);
    })
    .sort((a, b) => a - b);
  return { days, ...shifted };
};

/** The plain note for a task in another zone, or null when it runs in the tab's zone. */
export const zoneNote = (task: ZonedTask, tabZone: string | null): string | null => {
  if (!hasOwnZone(task, tabZone)) return null;
  const time = `${String(task.effectiveHour).padStart(2, "0")}:${String(task.effectiveMinute ?? 0).padStart(2, "0")}`;
  const own = zoneLabel(task.timeZone as string);
  const tab = zoneLabel(tabZone as string);
  const reset = own === "UTC" ? "Follows the game's reset" : "Runs";
  return `${reset} (${time} ${own}), so in ${tab} it moves by an hour between summer and winter.`;
};

/** The small tag beside a moving task's time (decision 56): "Reset" for a task on the game's reset,
 *  otherwise its own zone ("Tokyo time"); null when the time does not move. Tapping it shows zoneNote. */
export const zoneTag = (task: ZonedTask, tabZone: string | null): string | null => {
  if (!hasOwnZone(task, tabZone)) return null;
  const own = zoneLabel(task.timeZone as string);
  return own === "UTC" ? "Reset" : own;
};

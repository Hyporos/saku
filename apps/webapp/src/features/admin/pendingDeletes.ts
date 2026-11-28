// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
// Row deletes that wait for their Undo toast. A delete hides its rows at once and only runs when its
// time is up, when its toast is closed, or at once when the page is being left. Its rows stay hidden
// while it runs (until the list has refreshed) and come back if it fails or is undone.

export const UNDO_MS = 6000;

export interface PendingDelete {
  /** Row keys hidden from the lists while this delete waits or runs. */
  keys: string[];
  /** scoreWeek of each row deleted by name and date (no id): a write for that week sends this delete first. */
  weeks?: string[];
  /** Sends the delete. `leaving` is true when the page is going away and nothing can wait for an answer. */
  run: (leaving: boolean) => Promise<void>;
  onFail: (error: unknown) => void;
}

interface Timers {
  set: (fn: () => void, ms: number) => unknown;
  clear: (handle: unknown) => void;
}

interface Entry extends PendingDelete {
  timer: unknown;
  running: boolean;
  /** Settles once the delete has run and the list has refreshed. */
  done?: Promise<void>;
}

export function createPendingDeletes(onChange: (hidden: ReadonlySet<string>) => void, timers: Timers, delayMs = UNDO_MS) {
  const entries = new Map<string, Entry>();
  let seq = 0;

  const hidden = (): ReadonlySet<string> => new Set([...entries.values()].flatMap((e) => e.keys));
  const changed = () => onChange(hidden());

  const commit = (id: string, leaving = false): Promise<void> => {
    const entry = entries.get(id);
    if (!entry) return Promise.resolve();
    if (entry.done) return entry.done;
    timers.clear(entry.timer);
    entry.running = true;
    entry.done = (async () => {
      try {
        await entry.run(leaving);
      } catch (error) {
        entry.onFail(error);
      } finally {
        entries.delete(id);
        changed();
      }
    })();
    return entry.done;
  };

  return {
    /** Hides the rows and starts the countdown; returns the id the toast's Undo uses. */
    add(pending: PendingDelete): string {
      const id = `delete-${++seq}`;
      entries.set(id, { ...pending, running: false, timer: timers.set(() => commit(id), delayMs) });
      changed();
      return id;
    },
    /** Cancels a delete that has not started; false when it already runs or is gone. */
    undo(id: string): boolean {
      const entry = entries.get(id);
      if (!entry || entry.running) return false;
      timers.clear(entry.timer);
      entries.delete(id);
      changed();
      return true;
    },
    /** Runs one delete now (its toast was closed). */
    commit: (id: string) => commit(id),
    /** Runs now, and waits for, every delete holding one of these weeks: a write for them is about to go out. */
    flushWeeks(weeks: Iterable<string> | ((week: string) => boolean)): Promise<void[]> {
      const wanted = typeof weeks === "function" ? null : new Set(weeks);
      const match = typeof weeks === "function" ? weeks : (w: string) => wanted!.has(w);
      const ids = [...entries.entries()].filter(([, e]) => e.weeks?.some(match)).map(([id]) => id);
      return Promise.all(ids.map((id) => commit(id)));
    },
    /** Runs every waiting delete now: the page is being left. */
    flush(leaving: boolean): Promise<void[]> {
      return Promise.all([...entries.keys()].map((id) => commit(id, leaving)));
    },
    hidden,
  };
}

export type PendingDeletes = ReturnType<typeof createPendingDeletes>;

/** A score row's hidden key: its id, so a score added again for the same week shows; name and week without one. */
export const scoreKey = (character: string, date: string, id?: string) =>
  id ? `score-id:${id}` : `score:${character}|${date}`;
/** A character's week, as a delete sent by name and date holds it (PendingDelete.weeks). */
export const scoreWeek = (character: string, date: string) => `${character.toLowerCase()}|${date}`;
export const exceptionKey = (id: string) => `exception:${id}`;

import { useCallback, useEffect, useRef } from "react";
import axios from "axios";
import { useNotifications } from "../../../context/notifications";
import { isSessionExpired } from "../../../context/auth";
import { createPendingDeletes, UNDO_MS, type PendingDeletes } from "../pendingDeletes";

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

interface UndoableDelete {
  /** Row keys to hide (scoreKey / exceptionKey). */
  keys: string[];
  /** scoreWeek of each score deleted by name and date (see PendingDelete.weeks). */
  weeks?: string[];
  /** The DELETE urls, all sent together. */
  urls: string[];
  /** The toast: "Score deleted". */
  done: string;
  /** The error toast when it fails and the rows come back. */
  failed: string;
  /** Reloads the list once the delete has gone through, before the rows stop being hidden. */
  refresh: () => Promise<void>;
}

// While the page is going away nothing can wait for axios: keepalive lets the browser finish the request
const sendOnLeave = async (url: string) => {
  const res = await fetch(url, { method: "DELETE", credentials: "include", keepalive: true });
  if (!res.ok) throw new Error(`Delete failed: ${res.status}`);
};

/** Row deletes with an Undo toast: see pendingDeletes.ts. */
export function usePendingDeletes(setHidden: (hidden: ReadonlySet<string>) => void) {
  const { notify, dismiss } = useNotifications();
  const queueRef = useRef<PendingDeletes | null>(null);
  if (!queueRef.current) {
    queueRef.current = createPendingDeletes(setHidden, { set: (fn, ms) => setTimeout(fn, ms), clear: (h) => clearTimeout(h as ReturnType<typeof setTimeout>) });
  }

  // Leaving the site, reloading or hiding the tab sends what is waiting (a phone often drops a hidden
  // tab without a pagehide); leaving the admin panel inside the app does too
  useEffect(() => {
    const queue = queueRef.current!;
    const onLeave = () => queue.flush(true);
    const onHidden = () => {
      if (document.visibilityState === "hidden") queue.flush(true);
    };
    window.addEventListener("pagehide", onLeave);
    document.addEventListener("visibilitychange", onHidden);
    return () => {
      window.removeEventListener("pagehide", onLeave);
      document.removeEventListener("visibilitychange", onHidden);
      queue.flush(false);
    };
  }, []);

  const deleteWithUndo = useCallback(
    ({ keys, weeks, urls, done, failed, refresh }: UndoableDelete) => {
      const queue = queueRef.current!;
      let toastId = "";
      const id = queue.add({
        keys,
        weeks,
        run: async (leaving) => {
          dismiss(toastId);
          // Sent before the first await, so a page that is going away still sends them. A page that stays
          // (a hidden tab, or one kept for the back button) gets the answers and refreshes the list, so a
          // deleted row never comes back on screen.
          const results = await Promise.allSettled(urls.map((url) => (leaving ? sendOnLeave(url) : axios.delete(url))));
          await refresh();
          const rejected = results.find((r): r is PromiseRejectedResult => r.status === "rejected");
          if (rejected) throw rejected.reason;
        },
        onFail: (error) => {
          if (isSessionExpired(error)) return;
          notify("error", failed);
        },
      });
      toastId = notify("success", done, UNDO_MS, {
        action: {
          label: "Undo",
          onClick: () => {
            if (queue.undo(id)) dismiss(toastId);
          },
        },
        onClose: () => queue.commit(id),
      });
    },
    [notify, dismiss]
  );

  // Before a score write for a character's week: sends a delete that names that week and waits for it
  const flushScoreWeeks = useCallback(
    async (weeks: Iterable<string> | ((week: string) => boolean)) => {
      await queueRef.current!.flushWeeks(weeks);
    },
    []
  );

  return { deleteWithUndo, flushScoreWeeks };
}

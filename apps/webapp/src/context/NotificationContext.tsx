import { useCallback, useMemo, useRef, useState, type ReactNode } from "react";
import {
  NotificationActionsContext,
  NotificationListContext,
  type NotificationItem,
  type NotificationOptions,
  type NotificationType,
} from "./notifications";

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

// An error has to stay long enough to be read twice; 0 still means "until dismissed"
const ERROR_MIN_MS = 8000;

export const NotificationProvider = ({ children }: { children: ReactNode }) => {
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const timers = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  // Runs fn after ms and forgets the timer once it has fired
  const schedule = useCallback((key: string, ms: number, fn: () => void) => {
    timers.current.set(
      key,
      setTimeout(() => {
        timers.current.delete(key);
        fn();
      }, ms)
    );
  }, []);

  const dismiss = useCallback((id: string) => {
    // Mark as exiting first to play out-animation, then remove
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, exiting: true } : n))
    );
    schedule(`${id}-remove`, 300, () => {
      setNotifications((prev) => prev.filter((n) => n.id !== id));
    });
  }, [schedule]);

  const notify = useCallback(
    (type: NotificationType, message: string, requested = 4000, options: NotificationOptions = {}) => {
      const duration = type === "error" && requested > 0 ? Math.max(requested, ERROR_MIN_MS) : requested;
      const id = `notif-${Date.now()}-${Math.random().toString(36).slice(2)}`;
      setNotifications((prev) => {
        // Keep at most 5 visible; drop oldest if needed
        const next = prev.length >= 5 ? prev.slice(1) : prev;
        return [...next, { id, type, message, duration, ...options }];
      });

      if (duration > 0) schedule(id, duration, () => dismiss(id));

      return id;
    },
    [dismiss, schedule]
  );

  const actions = useMemo(() => ({ notify, dismiss }), [notify, dismiss]);

  return (
    <NotificationActionsContext.Provider value={actions}>
      <NotificationListContext.Provider value={notifications}>
        {children}
      </NotificationListContext.Provider>
    </NotificationActionsContext.Provider>
  );
};

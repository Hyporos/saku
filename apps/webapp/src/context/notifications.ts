import { createContext, useContext } from "react";

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

export type NotificationType = "success" | "error" | "info";

export interface NotificationItem {
  id: string;
  type: NotificationType;
  message: string;
  /** Auto-dismiss duration in ms. Default 4000, at least 8000 for errors. Pass 0 to persist until manually closed. */
  duration?: number;
  /** If true the bar animation is playing; false when animating out */
  exiting?: boolean;
  /** A button in the toast (the Undo of a row delete). */
  action?: { label: string; onClick: () => void };
  /** Runs when the person closes the toast with its close button. */
  onClose?: () => void;
}

export interface NotificationOptions {
  action?: NotificationItem["action"];
  onClose?: () => void;
}

export interface NotificationActions {
  /** Shows a toast and returns its id, for dismiss. */
  notify: (type: NotificationType, message: string, duration?: number, options?: NotificationOptions) => string;
  dismiss: (id: string) => void;
  /** Holds a toast's auto-dismiss while the person hovers or focuses it, and carries on after. */
  pause: (id: string) => void;
  resume: (id: string) => void;
}

// The actions never change and the list changes on every toast, so they are separate contexts:
// a component that only sends toasts does not re-render when one appears.
export const NotificationActionsContext = createContext<NotificationActions | null>(null);
export const NotificationListContext = createContext<NotificationItem[]>([]);

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

export const useNotifications = (): NotificationActions => {
  const ctx = useContext(NotificationActionsContext);
  if (!ctx) throw new Error("useNotifications must be used inside NotificationProvider");
  return ctx;
};

export const useNotificationList = () => useContext(NotificationListContext);

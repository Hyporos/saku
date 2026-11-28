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
}

export interface NotificationActions {
  notify: (type: NotificationType, message: string, duration?: number) => void;
  dismiss: (id: string) => void;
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

import { useCallback } from "react";
import type { AxiosError } from "axios";
import { useNotifications } from "../../../context/notifications";
import { isSessionExpired } from "../../../context/auth";

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

/** A toast for a failed admin request, worded from its status. An expired session already says so. */
export function useNotifyError() {
  const { notify } = useNotifications();
  return useCallback((e: unknown, fallback = "Something went wrong") => {
    if (isSessionExpired(e)) return;
    const ax = e as AxiosError<{ error?: string }>;
    const status = ax?.response?.status;
    if (status === 409) notify("error", ax?.response?.data?.error ?? "Name already in use");
    else if (status === 429) notify("error", "Rate limited — wait a moment and try again");
    else if (status === 400) notify("error", ax?.response?.data?.error ?? "Invalid input");
    else if (status === 403) notify("error", "Not authorized");
    else if (status === 404) notify("error", ax?.response?.data?.error ?? "Not found");
    else notify("error", ax?.response?.data?.error ?? fallback);
  }, [notify]);
}

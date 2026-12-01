import { useState, useCallback, useEffect } from "react";
import axios from "axios";
import { BOT_API } from "../constants";
import { useNotifications } from "../../../context/notifications";
import { isSessionExpired } from "../../../context/auth";
import type { ActionLogEntry } from "../types";

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

const MAX_ENTRIES = 500;

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

export const useActionLog = () => {
  const [actionLog, setActionLog] = useState<ActionLogEntry[]>([]);
  const [actionLogError, setActionLogError] = useState(false);
  // Only the first fetch shows the loading look; later refreshes keep the rows on screen
  const [actionLogLoading, setActionLogLoading] = useState(true);
  const { notify } = useNotifications();

  const refreshActionLog = useCallback(async () => {
    try {
      const res = await axios.get<ActionLogEntry[]>(`${BOT_API}/bot/api/admin/action-log`, {
        params: { limit: MAX_ENTRIES },
      });
      setActionLog(Array.isArray(res.data) ? res.data : []);
      setActionLogError(false);
    } catch (error) {
      console.error("Failed to fetch action log:", error);
      setActionLogError(true);
      if (!isSessionExpired(error)) notify("error", "Couldn't load the action log");
    } finally {
      setActionLogLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    refreshActionLog();
  }, [refreshActionLog]);

  const clearActionLog = useCallback(() => {
    return axios
      .delete(`${BOT_API}/bot/api/admin/action-log`)
      .then(() => setActionLog([]));
  }, []);

  return { actionLog, actionLogLoading, actionLogError, clearActionLog, refreshActionLog };
};

import { useCallback, useState } from "react";
import axios from "axios";
import { BOT_API } from "../constants";
import { useNotifications } from "../../../context/notifications";
import { isSessionExpired } from "../../../context/auth";
import type { ScheduledTask } from "../types";

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

export function useScheduledTasks() {
  const { notify } = useNotifications();
  const [scheduledTasks, setScheduledTasks] = useState<ScheduledTask[]>([]);
  const [scheduledTasksTimeZone, setScheduledTasksTimeZone] = useState<string | null>(null);
  const [scheduledTasksLoading, setScheduledTasksLoading] = useState(true);
  const [scheduledTasksError, setScheduledTasksError] = useState(false);

  const refreshScheduledTasks = useCallback(async () => {
    setScheduledTasksLoading(true);
    try {
      const { data } = await axios.get<{ timeZone?: string; tasks: ScheduledTask[] }>(
        `${BOT_API}/bot/api/admin/scheduled-tasks`,
        { withCredentials: true }
      );
      setScheduledTasksTimeZone(data.timeZone || null);
      setScheduledTasks(data.tasks);
      setScheduledTasksError(false);
    } catch (e) {
      setScheduledTasksError(true);
      if (!isSessionExpired(e)) notify("error", "Couldn't load scheduled tasks");
    } finally {
      setScheduledTasksLoading(false);
    }
  }, [notify]);

  return {
    scheduledTasks, scheduledTasksTimeZone, scheduledTasksLoading, scheduledTasksError, refreshScheduledTasks,
  };
}

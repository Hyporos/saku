import { useCallback, useState } from "react";
import axios from "axios";
import { BOT_API } from "../constants";
import { useNotifications } from "../../../context/notifications";
import { isSessionExpired } from "../../../context/auth";
import { useNotifyError } from "./useNotifyError";
import type { ScheduledTask } from "../types";

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

export function useScheduledTasks() {
  const { notify } = useNotifications();
  const notifyError = useNotifyError();
  const [scheduledTasks, setScheduledTasks] = useState<ScheduledTask[]>([]);
  const [scheduledTasksDstOffset, setScheduledTasksDstOffset] = useState<0 | 1>(0);
  const [scheduledTasksLoading, setScheduledTasksLoading] = useState(true);
  const [scheduledTasksError, setScheduledTasksError] = useState(false);
  const [scheduledTasksToggling, setScheduledTasksToggling] = useState(false);

  const refreshScheduledTasks = useCallback(async () => {
    setScheduledTasksLoading(true);
    try {
      const { data } = await axios.get<{ dstOffset: 0 | 1; tasks: ScheduledTask[] }>(
        `${BOT_API}/bot/api/admin/scheduled-tasks`,
        { withCredentials: true }
      );
      setScheduledTasksDstOffset(data.dstOffset);
      setScheduledTasks(data.tasks);
      setScheduledTasksError(false);
    } catch (e) {
      setScheduledTasksError(true);
      if (!isSessionExpired(e)) notify("error", "Couldn't load scheduled tasks");
    } finally {
      setScheduledTasksLoading(false);
    }
  }, [notify]);

  const toggleScheduledTasksDst = useCallback(async () => {
    const newOffset: 0 | 1 = scheduledTasksDstOffset === 0 ? 1 : 0;
    setScheduledTasksToggling(true);
    try {
      await axios.patch(
        `${BOT_API}/bot/api/admin/scheduled-tasks/dst`,
        { dstOffset: newOffset },
        { withCredentials: true }
      );
      await refreshScheduledTasks();
      notify(
        "success",
        newOffset === 1
          ? "Switched to Daylight Saving Time (EDT, UTC-4)"
          : "Switched to Standard Time (EST, UTC-5)"
      );
    } catch (e) {
      notifyError(e, "Failed to update DST setting");
    } finally {
      setScheduledTasksToggling(false);
    }
  }, [scheduledTasksDstOffset, refreshScheduledTasks, notify, notifyError]);

  return {
    scheduledTasks, scheduledTasksDstOffset, scheduledTasksLoading, scheduledTasksError, scheduledTasksToggling,
    refreshScheduledTasks, toggleScheduledTasksDst,
  };
}

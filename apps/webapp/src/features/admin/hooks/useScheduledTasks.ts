import { useCallback, useRef, useState } from "react";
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
  // Only the latest request writes or warns, so the mount fetch running twice gives one toast, not two
  const seqRef = useRef(0);

  const refreshScheduledTasks = useCallback(async () => {
    const seq = ++seqRef.current;
    setScheduledTasksLoading(true);
    try {
      const { data } = await axios.get<{ timeZone?: string; tasks: ScheduledTask[] }>(
        `${BOT_API}/bot/api/admin/scheduled-tasks`,
        { withCredentials: true }
      );
      if (seq !== seqRef.current) return;
      setScheduledTasksTimeZone(data.timeZone || null);
      setScheduledTasks(data.tasks);
      setScheduledTasksError(false);
    } catch (e) {
      if (seq !== seqRef.current) return;
      setScheduledTasksError(true);
      if (!isSessionExpired(e)) notify("error", "Couldn't load scheduled tasks");
    } finally {
      if (seq === seqRef.current) setScheduledTasksLoading(false);
    }
  }, [notify]);

  return {
    scheduledTasks, scheduledTasksTimeZone, scheduledTasksLoading, scheduledTasksError, refreshScheduledTasks,
  };
}

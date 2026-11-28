import { useCallback, useRef, useState } from "react";
import axios from "axios";
import { BOT_API } from "../constants";
import { useNotifications } from "../../../context/notifications";
import { isSessionExpired } from "../../../context/auth";
import type { ArchivedCharacter } from "../types";

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

/** Unlinked characters that can still be restored. A refresh keeps the rows on screen; Retry shows the spinner. */
export function useArchivedCharacters() {
  const { notify } = useNotifications();
  const [archivedCharacters, setArchivedCharacters] = useState<ArchivedCharacter[]>([]);
  const [archivedLoading, setArchivedLoading] = useState(true);
  const [archivedError, setArchivedError] = useState(false);
  // Only the latest request writes, so a slow mount fetch can't undo a refresh after a restore
  const seqRef = useRef(0);

  const refreshArchived = useCallback(async () => {
    const seq = ++seqRef.current;
    try {
      const { data } = await axios.get<ArchivedCharacter[]>(`${BOT_API}/bot/api/admin/archived-characters`);
      if (seq !== seqRef.current) return;
      setArchivedCharacters(Array.isArray(data) ? data : []);
      setArchivedError(false);
    } catch (e) {
      console.error(e);
      if (seq !== seqRef.current) return;
      setArchivedError(true);
      if (!isSessionExpired(e)) notify("error", "Couldn't load archived characters");
    } finally {
      if (seq === seqRef.current) setArchivedLoading(false);
    }
  }, [notify]);

  const retryArchived = useCallback(() => {
    setArchivedLoading(true);
    return refreshArchived();
  }, [refreshArchived]);

  return { archivedCharacters, archivedLoading, archivedError, refreshArchived, retryArchived };
}

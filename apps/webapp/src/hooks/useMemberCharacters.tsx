import axios from "axios";
import { useCallback, useEffect, useState } from "react";
import { apiBase } from "../config/apiBase";
import type { LoadStatus } from "./useCharacter";

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

/** The names of the characters linked to this Discord account. No record at all means none linked. */
const useMemberCharacters = (userId: string | undefined) => {
  const [status, setStatus] = useState<LoadStatus>("loading");
  const [names, setNames] = useState<string[]>([]);
  const [attempt, setAttempt] = useState(0);
  const retry = useCallback(() => setAttempt((n) => n + 1), []);

  useEffect(() => {
    setStatus("loading");
    if (!userId) return;
    const controller = new AbortController();

    const load = async () => {
      try {
        const res = await axios.get<{ characters?: string[] }>(
          `${apiBase}/bot/api/user/${encodeURIComponent(userId)}`,
          { signal: controller.signal }
        );
        setNames(Array.isArray(res.data.characters) ? res.data.characters : []);
        setStatus("ready");
      } catch (error) {
        if (axios.isCancel(error)) return;
        if (axios.isAxiosError(error) && error.response?.status === 404) {
          setNames([]);
          setStatus("ready");
          return;
        }
        console.error("Error fetching linked characters:", error);
        setStatus("error");
      }
    };
    load();

    return () => controller.abort();
  }, [userId, attempt]);

  return { status, names, retry };
};

export default useMemberCharacters;

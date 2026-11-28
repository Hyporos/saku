import { useCallback, useMemo, useRef, useState } from "react";
import axios from "axios";
import { BOT_API } from "../constants";
import { useNotifications } from "../../../context/notifications";
import { isSessionExpired } from "../../../context/auth";
import type { UserDoc, ExceptionDoc, CharDetail, LiveUser, LiveScore } from "../types";
import { exceptionKey, scoreKey } from "../pendingDeletes";

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

const usersCacheKey = "admin_users_cache_v1";
const exceptionsCacheKey = "admin_exceptions_cache_v1";

const readCache = <T,>(key: string): T | null => {
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
};

const writeCache = <T,>(key: string, value: T) => {
  try {
    sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore cache write failures
  }
};

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

/**
 * Owns raw MongoDB data (users, exceptions, events), loading states, refresh functions,
 * and the three derived flat views (liveUsers, liveCharacters, liveScores) that power
 * every other tab.
 */
export function useDataFetching() {
  const [storedUsers, setUserData] = useState<UserDoc[]>(() => readCache<UserDoc[]>(usersCacheKey) ?? []);
  const [usersLoading, setUsersLoading] = useState(false);
  const [storedExceptions, setExceptionsData] = useState<ExceptionDoc[]>(() => readCache<ExceptionDoc[]>(exceptionsCacheKey) ?? []);
  // Rows whose delete waits for its Undo toast (usePendingDeletes): every view leaves them out
  const [hiddenRows, setHiddenRows] = useState<ReadonlySet<string>>(() => new Set());
  const [exceptionsLoading, setExceptionsLoading] = useState(false);
  const [usersError, setUsersError] = useState(false);
  const [exceptionsError, setExceptionsError] = useState(false);
  const { notify } = useNotifications();

  // The cache only paints the first frame: each mount still fetches once, so a reload shows
  // what changed since. The refs let a section switch (force=false) skip a list already
  // fetched, and share a request still in flight, without closing over state.
  const usersLoadedRef = useRef(false);
  const exceptionsLoadedRef = useRef(false);
  const usersInFlightRef = useRef<Promise<void> | null>(null);
  const exceptionsInFlightRef = useRef<Promise<void> | null>(null);
  // While the cached copy is on screen the mount fetch runs without a spinner
  const usersCachedRef = useRef(storedUsers.length > 0);
  // Only the latest request writes: an older one that answers late (the mount fetch racing a save's
  // refresh) would put the pre-save list back on screen
  const usersSeqRef = useRef(0);
  const exceptionsSeqRef = useRef(0);
  const exceptionsCachedRef = useRef(storedExceptions.length > 0);

  const refreshUsers = useCallback((force = true): Promise<void> => {
    if (!force && usersLoadedRef.current) return Promise.resolve();
    if (!force && usersInFlightRef.current) return usersInFlightRef.current;
    if (!usersCachedRef.current) setUsersLoading(true);
    usersCachedRef.current = false;
    const seq = ++usersSeqRef.current;
    const request = axios
      .get<UserDoc[]>(`${BOT_API}/bot/api/admin/users`)
      .then((res) => {
        if (seq !== usersSeqRef.current) return;
        const next = Array.isArray(res.data) ? res.data : [];
        setUserData(next);
        setUsersError(false);
        usersLoadedRef.current = true;
        writeCache(usersCacheKey, next);
      })
      .catch((e) => {
        console.error(e);
        if (seq !== usersSeqRef.current) return;
        setUsersError(true);
        if (!isSessionExpired(e)) notify("error", "Couldn't load users and scores");
      })
      .finally(() => {
        if (seq !== usersSeqRef.current) return;
        usersInFlightRef.current = null;
        setUsersLoading(false);
      }) as Promise<void>;
    usersInFlightRef.current = request;
    return request;
  }, [notify]);

  const refreshExceptions = useCallback((force = true): Promise<void> => {
    if (!force && exceptionsLoadedRef.current) return Promise.resolve();
    if (!force && exceptionsInFlightRef.current) return exceptionsInFlightRef.current;
    if (!exceptionsCachedRef.current) setExceptionsLoading(true);
    exceptionsCachedRef.current = false;
    const seq = ++exceptionsSeqRef.current;
    const request = axios
      .get<ExceptionDoc[]>(`${BOT_API}/bot/api/admin/exceptions`)
      .then((res) => {
        if (seq !== exceptionsSeqRef.current) return;
        const next = Array.isArray(res.data) ? res.data : [];
        setExceptionsData(next);
        setExceptionsError(false);
        exceptionsLoadedRef.current = true;
        writeCache(exceptionsCacheKey, next);
      })
      .catch((e) => {
        console.error(e);
        if (seq !== exceptionsSeqRef.current) return;
        setExceptionsError(true);
        if (!isSessionExpired(e)) notify("error", "Couldn't load exceptions");
      })
      .finally(() => {
        if (seq !== exceptionsSeqRef.current) return;
        exceptionsInFlightRef.current = null;
        setExceptionsLoading(false);
      }) as Promise<void>;
    exceptionsInFlightRef.current = request;
    return request;
  }, [notify]);

  // ⎯⎯ Derived flat views ⎯⎯ //

  const userData: UserDoc[] = useMemo(() => {
    if (!hiddenRows.size) return storedUsers;
    return storedUsers.map((u) => ({
      ...u,
      characters: u.characters.map((c) => ({ ...c, scores: c.scores.filter((s) => !hiddenRows.has(scoreKey(c.name, s.date, s._id))) })),
    }));
  }, [storedUsers, hiddenRows]);

  const exceptionsData: ExceptionDoc[] = useMemo(
    () => (hiddenRows.size ? storedExceptions.filter((e) => !hiddenRows.has(exceptionKey(e._id))) : storedExceptions),
    [storedExceptions, hiddenRows]
  );

  // Memoized on the raw data: rebuilding these (every score, sorted) on each render made typing slow
  const liveUsers: LiveUser[] = useMemo(() => userData.map((u) => ({
    id: u._id,
    graphColor: u.graphColor,
    characterCount: u.characters.length,
    username: u.username ?? null,
    nickname: u.nickname ?? null,
    role: u.role ?? null,
  })), [userData]);

  const liveCharacters: CharDetail[] = useMemo(() => userData.flatMap((u) =>
    u.characters.map((c) => {
      const participated = c.scores.filter((s) => s.score > 0).length;
      const total = c.scores.length;
      return {
        ...c,
        userId: u._id,
        scoreCount: total,
        participationRate: total > 0 ? Math.round((participated / total) * 100) : 0,
      };
    })
  ), [userData]);

  const liveScores: LiveScore[] = useMemo(() => liveCharacters
    .flatMap((c) =>
      c.scores.map((s) => ({
        _id: s._id,
        character: c.name,
        userId: c.userId,
        date: s.date,
        score: s.score,
      }))
    )
    .sort((a, b) => b.date.localeCompare(a.date)), [liveCharacters]);

  return {
    userData, setUserData, usersLoading, usersError,
    exceptionsData, exceptionsLoading, exceptionsError,
    refreshUsers, refreshExceptions, setHiddenRows,
    liveUsers, liveCharacters, liveScores,
  };
}

import { useEffect, useRef, useState } from "react";
import axios, { type AxiosError } from "axios";
import { apiBase } from "../config/apiBase";
import { clearSessionCache } from "../lib/logout";
import { AuthContext, markSessionExpired, noteSignedOut, type AuthUser } from "./auth";

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

const ME_URL = `${apiBase}/auth/me`;

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const loggedInRef = useRef(false);

  useEffect(() => {
    // Check whether the user already has an active session on load
    axios
      .get<AuthUser>(ME_URL, { withCredentials: true })
      .then((res) => {
        loggedInRef.current = true;
        setUser(res.data);
      })
      .catch(() => setUser(null))
      .finally(() => setIsLoading(false));
  }, []);

  // A session that ends mid-use: ProtectedRoute sends them straight to /login, which says they were signed out
  useEffect(() => {
    const expire = (error: AxiosError) => {
      markSessionExpired(error);
      if (!loggedInRef.current) return;
      loggedInRef.current = false;
      clearSessionCache();
      noteSignedOut();
      setUser(null);
    };

    const id = axios.interceptors.response.use(undefined, async (error: AxiosError) => {
      const status = error.response?.status;
      const url = error.config?.url ?? "";
      if (url === ME_URL) return Promise.reject(error);
      if (status === 401) {
        expire(error);
      } else if (status === 403 && url.includes("/bot/api/admin/") && loggedInRef.current) {
        // The auth server answers 403 when there is no session at all; ask it which one this is
        const stillIn = await axios.get(ME_URL).then(() => true, () => false);
        if (!stillIn) expire(error);
      }
      return Promise.reject(error);
    });
    return () => axios.interceptors.response.eject(id);
  }, []);

  return (
    <AuthContext.Provider value={{ user, isLoading }}>
      {children}
    </AuthContext.Provider>
  );
};

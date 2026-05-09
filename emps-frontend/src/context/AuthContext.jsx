import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createApiClient } from "../api/http";

const STORAGE_KEY = "emps.auth.session";
const DEFAULT_API_URL = "http://localhost:3000/api";
const VITE_API_URL =
  typeof import.meta !== "undefined" && import.meta.env
    ? import.meta.env.VITE_API_BASE_URL
    : undefined;
const LEGACY_API_URL =
  typeof process !== "undefined" ? process.env?.REACT_APP_API_BASE_URL : undefined;
const RESOLVED_API_URL = VITE_API_URL || LEGACY_API_URL || DEFAULT_API_URL;

const AuthContext = createContext(null);

// ── Token helpers (from files3) ───────────────────────────────────────────────
function decodeToken(token) {
  try {
    const payload = token.split(".")[1];
    return JSON.parse(atob(payload.replace(/-/g, "+").replace(/_/g, "/")));
  } catch {
    return null;
  }
}

function isTokenExpired(decoded) {
  if (!decoded?.exp) return true;
  return decoded.exp * 1000 < Date.now();
}

// ── Session persistence ───────────────────────────────────────────────────────
const readStoredSession = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed?.accessToken || !parsed?.refreshToken || !parsed?.user) {
      return null;
    }
    return parsed;
  } catch (_error) {
    return null;
  }
};

export const AuthProvider = ({ children }) => {
  const [session, setSession] = useState({
    user: null,
    accessToken: null,
    refreshToken: null,
    ready: false,
  });

  const refreshInFlightRef = useRef(null);
  const accessTokenRef = useRef(null);
  const refreshTokenRef = useRef(null);

  const persistSession = useCallback((payload) => {
    const next = {
      user: payload.user,
      accessToken: payload.accessToken,
      refreshToken: payload.refreshToken,
      ready: true,
    };

    accessTokenRef.current = next.accessToken;
    refreshTokenRef.current = next.refreshToken;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    setSession(next);
  }, []);

  const clearSession = useCallback(() => {
    accessTokenRef.current = null;
    refreshTokenRef.current = null;
    localStorage.removeItem(STORAGE_KEY);
    setSession({
      user: null,
      accessToken: null,
      refreshToken: null,
      ready: true,
    });
  }, []);

  useEffect(() => {
    const stored = readStoredSession();
    if (stored) {
      // Validate access token expiry on restore (from files3)
      const decoded = stored.accessToken ? decodeToken(stored.accessToken) : null;
      if (decoded && isTokenExpired(decoded)) {
        // Token expired — clear and let user re-login
        clearSession();
        return;
      }
      accessTokenRef.current = stored.accessToken;
      refreshTokenRef.current = stored.refreshToken;
      setSession({
        user: stored.user,
        accessToken: stored.accessToken,
        refreshToken: stored.refreshToken,
        ready: true,
      });
      return;
    }

    setSession((prev) => ({ ...prev, ready: true }));
  }, [clearSession]);

  const refreshTokens = useCallback(async () => {
    if (!refreshTokenRef.current) {
      return null;
    }

    if (refreshInFlightRef.current) {
      return refreshInFlightRef.current;
    }

    const refreshOperation = (async () => {
      try {
        const response = await fetch(
          `${RESOLVED_API_URL}/auth/refresh`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ refreshToken: refreshTokenRef.current }),
          }
        );

        let payload = null;
        try {
          payload = await response.json();
        } catch (_error) {
          payload = null;
        }

        if (!response.ok || !payload?.success) {
          clearSession();
          return null;
        }

        persistSession(payload.data);
        return payload.data.accessToken;
      } catch (_error) {
        clearSession();
        return null;
      } finally {
        refreshInFlightRef.current = null;
      }
    })();

    refreshInFlightRef.current = refreshOperation;
    return refreshOperation;
  }, [clearSession, persistSession]);

  const api = useMemo(
    () =>
      createApiClient({
        getAccessToken: () => accessTokenRef.current,
        refreshTokens,
      }),
    [refreshTokens]
  );

  const login = useCallback(
    async (credentials) => {
      const data = await api.login(credentials);
      persistSession(data);
      return data.user;
    },
    [api, persistSession]
  );

  const logout = useCallback(async () => {
    const refreshToken = refreshTokenRef.current;
    if (refreshToken) {
      try {
        await api.logout(refreshToken);
      } catch (_error) {
        // Ignore logout errors and clear local state regardless.
      }
    }
    clearSession();
  }, [api, clearSession]);

  const hasAnyRole = useCallback(
    (roles = []) => {
      if (!session.user) return false;
      if (roles.length === 0) return true;
      return roles.includes(session.user.role);
    },
    [session.user]
  );

  const value = useMemo(
    () => ({
      user: session.user,
      isReady: session.ready,
      isAuthenticated: Boolean(session.accessToken && session.user),
      login,
      logout,
      refreshTokens,
      hasAnyRole,
      api,
    }),
    [api, hasAnyRole, login, logout, refreshTokens, session]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return context;
};

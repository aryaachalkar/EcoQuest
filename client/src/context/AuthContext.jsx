// ═══════════════════════════════════════════════════════════════
//  Authentication Context — client/src/context/AuthContext.jsx
//
//  Stores ONLY the JWT token string in localStorage.
//  User profile and stats are always fetched fresh from /api/users/me.
// ═══════════════════════════════════════════════════════════════

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { loginUser, registerStudent } from '../api/authApi';
import { getCurrentUser } from '../api/userApi';
import {
  ApiClientError,
  clearStoredToken,
  getStoredToken,
  setStoredToken,
  setUnauthorizedHandler,
} from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => getStoredToken());
  const tokenRef = useRef(token);
  const [user, setUser] = useState(null);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(Boolean(token));
  const [sessionNotice, setSessionNotice] = useState('');
  const [hydrationError, setHydrationError] = useState(false);

  useEffect(() => {
    tokenRef.current = token;
  }, [token]);

  const clearSession = useCallback((notice = '', { tokenAlreadyCleared = false } = {}) => {
    let finalNotice = notice;
    if (!tokenAlreadyCleared) {
      try {
        clearStoredToken();
      } catch (err) {
        finalNotice = notice
          ? `${notice} ${err.message}`
          : `You have been signed out, but browser storage could not be cleared. ${err.message}`;
      }
    }

    tokenRef.current = null;
    setToken(null);
    setUser(null);
    setStats(null);
    setHydrationError(false);
    setSessionNotice(finalNotice);
    return finalNotice === notice;
  }, []);

  // Register global 401 handler so expired/revoked tokens always sign out cleanly.
  useEffect(() => {
    setUnauthorizedHandler((message) => {
      clearSession(message || 'Your session expired. Please sign in again.', {
        tokenAlreadyCleared: true,
      });
    });
    return () => setUnauthorizedHandler(null);
  }, [clearSession]);

  const refreshUser = useCallback(async ({ signal } = {}) => {
    const currentToken = getStoredToken();
    if (!currentToken) {
      setLoading(false);
      return null;
    }

    try {
      const data = await getCurrentUser({ signal });
      if (signal?.aborted || getStoredToken() !== currentToken) return null;

      if (!data || typeof data !== 'object' || !data.user || typeof data.user !== 'object' || Array.isArray(data.user)) {
        throw new ApiClientError('Received an invalid profile response from the server.', {
          status: 502,
        });
      }

      const nextStats =
        data.stats && typeof data.stats === 'object' && !Array.isArray(data.stats)
          ? data.stats
          : null;

      setUser(data.user);
      setStats(nextStats);
      setHydrationError(false);
      setSessionNotice('');
      return data;
    } catch (err) {
      if (err?.name === 'AbortError' || signal?.aborted) return null;
      if (getStoredToken() !== currentToken) return null;

      if (err?.status === 401) {
        clearSession(err.message || 'Your session is no longer valid. Please sign in again.');
      } else {
        setHydrationError(true);
        setSessionNotice(
          `Unable to verify your session right now. Please try again. ${
            err?.message || 'Check your connection and try again.'
          }`
        );
      }
      return null;
    } finally {
      if (!signal?.aborted && getStoredToken() === currentToken) {
        setLoading(false);
      }
    }
  }, [clearSession]);

  // Hydrate user profile from backend on initial boot or token change.
  useEffect(() => {
    if (!token) {
      setLoading(false);
      return;
    }
    const controller = new AbortController();
    setLoading(true);
    refreshUser({ signal: controller.signal });
    return () => controller.abort();
  }, [token, refreshUser]);

  const login = useCallback(async (credentials) => {
    setSessionNotice('');
    setHydrationError(false);
    const data = await loginUser(credentials);
    setStoredToken(data.token);
    const isSameToken = tokenRef.current === data.token;
    tokenRef.current = data.token;
    setStats(null);
    setToken(data.token);
    setUser(data.user);
    if (isSameToken) {
      await refreshUser();
    }
    return data;
  }, [refreshUser]);

  const register = useCallback(async (payload) => {
    setSessionNotice('');
    setHydrationError(false);
    const data = await registerStudent(payload);
    setStoredToken(data.token);
    const isSameToken = tokenRef.current === data.token;
    tokenRef.current = data.token;
    setStats(null);
    setToken(data.token);
    setUser(data.user);
    if (isSameToken) {
      await refreshUser();
    }
    return data;
  }, [refreshUser]);

  const logout = useCallback(() => {
    clearSession('');
  }, [clearSession]);

  const applyUserUpdate = useCallback((nextUser) => {
    setUser(nextUser);
  }, []);

  const clearSessionNotice = useCallback(() => {
    setSessionNotice('');
    setHydrationError(false);
  }, []);

  const value = useMemo(
    () => ({
      token,
      user,
      stats,
      loading,
      isAuthenticated: Boolean(token && user),
      sessionNotice,
      hydrationError,
      login,
      register,
      logout,
      refreshUser,
      applyUserUpdate,
      clearSessionNotice,
    }),
    [
      token,
      user,
      stats,
      loading,
      sessionNotice,
      hydrationError,
      login,
      register,
      logout,
      refreshUser,
      applyUserUpdate,
      clearSessionNotice,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider');
  }
  return ctx;
}

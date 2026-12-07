import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { setAccessToken, setUnauthorizedHandler } from '@/lib/axios';
import { storage, STORAGE_KEYS } from '@/lib/storage';
import { authApi } from '@/services/authApi';
import { AuthContext } from './AuthContext';

/**
 * Session state. The JWT is held in memory (axios) and mirrored to localStorage so a reload
 * keeps the user signed in; on load the session is verified with GET /auth/me.
 * Must render inside the router (it navigates on session expiry).
 */
export function AuthProvider({ children }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [user, setUser] = useState(null);
  const [status, setStatus] = useState(() => (storage.get(STORAGE_KEYS.token) ? 'loading' : 'ready'));
  const restoring = useRef(false);

  const clearSession = useCallback(() => {
    setAccessToken(null);
    storage.remove(STORAGE_KEYS.token);
    setUser(null);
    queryClient.clear();
  }, [queryClient]);

  const startSession = useCallback((token, nextUser) => {
    setAccessToken(token);
    storage.set(STORAGE_KEYS.token, token);
    setUser(nextUser);
    setStatus('ready');
  }, []);

  // Restore a saved session once
  useEffect(() => {
    if (restoring.current) return;
    restoring.current = true;
    const token = storage.get(STORAGE_KEYS.token);
    if (!token) return;
    setAccessToken(token);
    authApi
      .me()
      .then((data) => setUser(data.user))
      .catch(() => {
        setAccessToken(null);
        storage.remove(STORAGE_KEYS.token);
      })
      .finally(() => setStatus('ready'));
  }, []);

  // Any 401 from the API while signed in = session expired
  useEffect(() => {
    setUnauthorizedHandler(() => {
      clearSession();
      toast.error('Your session has expired. Please sign in again.', { id: 'session-expired' });
      navigate('/login', { replace: true, state: { from: window.location.pathname } });
    });
    return () => setUnauthorizedHandler(null);
  }, [clearSession, navigate]);

  const login = useCallback(
    async (credentials) => {
      const data = await authApi.login(credentials);
      startSession(data.token, data.user);
      return data.user;
    },
    [startSession],
  );

  const register = useCallback(
    async (body) => {
      const data = await authApi.register(body);
      startSession(data.token, data.user);
      return data.user;
    },
    [startSession],
  );

  const logout = useCallback(() => {
    clearSession();
    toast.success('You have been signed out.');
    navigate('/', { replace: true });
  }, [clearSession, navigate]);

  // Lets the profile page update the cached user after an edit
  const updateUser = useCallback((patch) => setUser((u) => (u ? { ...u, ...patch } : u)), []);

  const value = useMemo(
    () => ({
      user,
      role: user?.role ?? null,
      isAuthenticated: !!user,
      isLoading: status === 'loading',
      login,
      register,
      logout,
      updateUser,
    }),
    [user, status, login, register, logout, updateUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

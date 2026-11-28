import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { authApi } from '@/api/auth';
import { tokenStore } from '@/api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState(null);
  const [status, setStatus] = useState(() => (tokenStore.get() ? 'loading' : 'unauthenticated'));
  const userRef = useRef(null);
  userRef.current = user;

  // Restore the session from a stored token.
  useEffect(() => {
    if (!tokenStore.get()) return;
    let cancelled = false;
    authApi
      .me()
      .then((me) => {
        if (cancelled) return;
        setUser(me);
        setStatus('authenticated');
      })
      .catch(() => {
        if (cancelled) return;
        tokenStore.clear();
        setStatus('unauthenticated');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const logout = useCallback(
    (reason) => {
      tokenStore.clear();
      setUser(null);
      setStatus('unauthenticated');
      queryClient.clear();
      if (reason === 'expired') toast.error('Your session expired. Log in again to continue.', { id: 'expired' });
    },
    [queryClient]
  );

  // The Axios interceptor fires this on any 401.
  useEffect(() => {
    const handler = () => {
      if (userRef.current) logout('expired');
    };
    window.addEventListener('auth:logout', handler);
    return () => window.removeEventListener('auth:logout', handler);
  }, [logout]);

  const login = useCallback(async (email, password) => {
    const { token, user: me } = await authApi.login(email, password);
    tokenStore.set(token);
    setUser(me);
    setStatus('authenticated');
    return me;
  }, []);

  const value = useMemo(
    () => ({ user, status, isAdmin: user?.role === 'admin', login, logout: () => logout() }),
    [user, status, login, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}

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

  /** Starts a session from a token issued elsewhere (e.g. accepting an invitation with a new account). */
  const setSession = useCallback(
    (token, me) => {
      queryClient.clear();
      tokenStore.set(token);
      setUser(me);
      setStatus('authenticated');
    },
    [queryClient]
  );

  /** Reloads the user (and their organisation roles) after memberships change. */
  const refresh = useCallback(async () => {
    const me = await authApi.me();
    setUser(me);
    queryClient.invalidateQueries();
    return me;
  }, [queryClient]);

  const value = useMemo(() => {
    // Roles are per organisation: { [organisationId]: 'admin' | 'user' }.
    const roles = Object.fromEntries((user?.memberships || []).map((m) => [m.organisation._id, m.role]));
    const orgRole = (orgId) => (orgId ? roles[orgId?._id || orgId] || null : null);
    return {
      user,
      status,
      // Admin of at least one organisation (shows the admin dashboard and Team & access).
      isAdmin: Object.values(roles).includes('admin'),
      memberships: user?.memberships || [],
      orgRole,
      isOrgAdmin: (orgId) => orgRole(orgId) === 'admin',
      adminOrganisations: (user?.memberships || []).filter((m) => m.role === 'admin').map((m) => m.organisation),
      login,
      setSession,
      refresh,
      logout: () => logout(),
    };
  }, [user, status, login, setSession, refresh, logout]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}

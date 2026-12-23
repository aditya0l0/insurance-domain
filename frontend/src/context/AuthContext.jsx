/* eslint-disable react-refresh/only-export-components */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  clearStoredToken,
  getStoredToken,
  setStoredToken,
  setUnauthorizedHandler,
} from '../api/client';
import { fetchCurrentUser, login as loginRequest } from '../api/authApi';

const AuthContext = createContext(null);

export const ROLE_HOME_ROUTES = {
  ROLE_ADMIN: '/admin',
  ROLE_AGENT: '/agent',
  ROLE_USER: '/user',
};

export function defaultRouteForRole(roleOrUser) {
  if (!roleOrUser) return '/login';

  if (typeof roleOrUser === 'string') {
    return ROLE_HOME_ROUTES[roleOrUser] || '/login';
  }

  const primary = roleOrUser.primaryRole;
  if (primary && ROLE_HOME_ROUTES[primary]) {
    return ROLE_HOME_ROUTES[primary];
  }

  const roles = Array.isArray(roleOrUser.roles) ? roleOrUser.roles : [];
  if (roles.includes('ROLE_ADMIN')) return '/admin';
  if (roles.includes('ROLE_AGENT')) return '/agent';
  if (roles.includes('ROLE_USER')) return '/user';
  return '/login';
}

function matchesRoutePrefix(pathname, prefix) {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

export function isPathAllowedForUser(pathname, user) {
  if (!pathname || !user) return false;
  const roles = Array.isArray(user.roles) ? user.roles : [];
  if (matchesRoutePrefix(pathname, '/admin')) return roles.includes('ROLE_ADMIN');
  if (matchesRoutePrefix(pathname, '/agent')) return roles.includes('ROLE_AGENT');
  if (matchesRoutePrefix(pathname, '/user')) return roles.includes('ROLE_USER');
  return false;
}

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => getStoredToken());
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(() => Boolean(getStoredToken()));
  const sessionGenerationRef = useRef(0);
  const hydrationAbortRef = useRef(null);

  const abortHydration = useCallback(() => {
    if (hydrationAbortRef.current) {
      hydrationAbortRef.current.abort();
      hydrationAbortRef.current = null;
    }
  }, []);

  const logout = useCallback(() => {
    sessionGenerationRef.current += 1;
    abortHydration();
    clearStoredToken();
    setToken(null);
    setUser(null);
    setIsLoading(false);
  }, [abortHydration]);

  useEffect(() => {
    return setUnauthorizedHandler(() => {
      logout();
    });
  }, [logout]);

  useEffect(() => {
    let cancelled = false;

    async function hydrateSession() {
      const stored = getStoredToken();
      if (!stored) {
        setIsLoading(false);
        return;
      }

      const generation = ++sessionGenerationRef.current;
      const controller = new AbortController();
      hydrationAbortRef.current = controller;
      setIsLoading(true);

      try {
        const currentUser = await fetchCurrentUser({ signal: controller.signal });
        if (!cancelled && generation === sessionGenerationRef.current) {
          setToken(stored);
          setUser(currentUser);
        }
      } catch (err) {
        if (err?.isCanceled) return;
        if (!cancelled && generation === sessionGenerationRef.current) {
          clearStoredToken();
          setToken(null);
          setUser(null);
        }
      } finally {
        if (hydrationAbortRef.current === controller) {
          hydrationAbortRef.current = null;
        }
        if (!cancelled && generation === sessionGenerationRef.current) {
          setIsLoading(false);
        }
      }
    }

    hydrateSession();

    return () => {
      cancelled = true;
      abortHydration();
    };
  }, [abortHydration]);

  const login = useCallback(
    async (credentials) => {
      sessionGenerationRef.current += 1;
      abortHydration();
      const data = await loginRequest(credentials);
      sessionGenerationRef.current += 1;
      setStoredToken(data.token);
      setToken(data.token);
      setUser(data.user);
      setIsLoading(false);
      return data;
    },
    [abortHydration]
  );

  const hasRole = useCallback(
    (requiredRole) => {
      if (!user || !Array.isArray(user.roles)) return false;
      if (Array.isArray(requiredRole)) {
        return requiredRole.some((role) => user.roles.includes(role));
      }
      return user.roles.includes(requiredRole);
    },
    [user]
  );

  const value = useMemo(
    () => ({
      token,
      user,
      isAuthenticated: Boolean(token && user),
      isLoading,
      login,
      logout,
      hasRole,
      defaultRouteForRole,
    }),
    [token, user, isLoading, login, logout, hasRole]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

export default AuthContext;

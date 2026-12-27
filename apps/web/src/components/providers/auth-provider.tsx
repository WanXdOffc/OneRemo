"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  api,
  getStoredToken,
  setStoredToken,
  type PlanType,
  type UserResponse,
} from "@/lib/api";
import { getSupabaseBrowserClient } from "@/lib/supabase";

interface AuthContextValue {
  user: UserResponse | null;
  token: string | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  loginWithToken: (token: string, user?: UserResponse) => Promise<UserResponse>;
  devLogin: (plan?: PlanType) => Promise<UserResponse>;
  refreshUser: () => Promise<UserResponse | null>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserResponse | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const hydrate = useCallback(async () => {
    const existing = getStoredToken();
    if (!existing) {
      setToken(null);
      setUser(null);
      setIsLoading(false);
      return;
    }

    try {
      const me = await api.auth.me(existing);
      setToken(existing);
      setUser(me);
    } catch {
      setStoredToken(null);
      setToken(null);
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  const loginWithToken = useCallback(
    async (accessToken: string, initialUser?: UserResponse) => {
      setStoredToken(accessToken);
      setToken(accessToken);
      if (initialUser) {
        setUser(initialUser);
        setIsLoading(false);
        return initialUser;
      }
      const me = await api.auth.me(accessToken);
      setUser(me);
      setIsLoading(false);
      return me;
    },
    []
  );

  const devLogin = useCallback(
    async (plan: PlanType = "PREMIUM") => {
      const email =
        plan === "PREMIUM" ? "dev@oneremo.local" : "free-dev@oneremo.local";
      const name =
        plan === "PREMIUM" ? "OneRemo Dev (Premium)" : "OneRemo Dev (Free)";
      const res = await api.auth.devLogin({
        email,
        name,
        plan,
        grant_store_templates: plan === "PREMIUM",
      });
      setStoredToken(res.access_token);
      setToken(res.access_token);
      setUser(res.user);
      setIsLoading(false);
      return res.user;
    },
    []
  );

  const refreshUser = useCallback(async () => {
    const activeToken = getStoredToken();
    if (!activeToken) return null;
    try {
      const me = await api.auth.me(activeToken);
      setUser(me);
      return me;
    } catch {
      return null;
    }
  }, []);

  const logout = useCallback(async () => {
    setStoredToken(null);
    setToken(null);
    setUser(null);
    const supabase = getSupabaseBrowserClient();
    if (supabase) {
      await supabase.auth.signOut().catch(() => undefined);
    }
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      token,
      isLoading,
      isAuthenticated: Boolean(user && token),
      loginWithToken,
      devLogin,
      refreshUser,
      logout,
    }),
    [user, token, isLoading, loginWithToken, devLogin, refreshUser, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth harus dipanggil di dalam <AuthProvider>.");
  }
  return ctx;
}

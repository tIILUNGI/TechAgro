"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { api, clearStoredToken, getStoredToken, setStoredToken } from "@/lib/api";
import type { User } from "@/types";

type AuthContextValue = {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (payload: {
    organization_name: string;
    organization_slug: string;
    full_name: string;
    email: string;
    password: string;
  }) => Promise<void>;
  logout: () => Promise<void>;
  refreshMe: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);
/** Rotas acessíveis sem sessão iniciada. */
export const PUBLIC_PATHS = ["/", "/login"];

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();
  const pathname = usePathname();

  async function refreshMe() {
    const token = getStoredToken();
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const me = await api.me();
      setUser(me);
    } catch {
      clearStoredToken();
      setUser(null);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    refreshMe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (loading) return;
    const isPublic = PUBLIC_PATHS.includes(pathname);
    if (!user && !isPublic) router.replace("/login");
    if (user && pathname === "/login") router.replace("/dashboard");
  }, [user, loading, pathname, router]);

  async function login(email: string, password: string) {
    const res = await api.login({ email, password });
    setStoredToken(res.access_token);
    setUser(res.user);
    router.push("/dashboard");
  }

  async function register(payload: {
    organization_name: string;
    organization_slug: string;
    full_name: string;
    email: string;
    password: string;
  }) {
    const res = await api.register(payload);
    setStoredToken(res.access_token);
    setUser(res.user);
    router.push("/dashboard");
  }

  async function logout() {
    try {
      if (getStoredToken()) await api.logout();
    } catch {
      // ignore
    } finally {
      clearStoredToken();
      setUser(null);
      router.push("/login");
    }
  }

  const value = useMemo(
    () => ({ user, loading, login, register, logout, refreshMe }),
    [user, loading]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}

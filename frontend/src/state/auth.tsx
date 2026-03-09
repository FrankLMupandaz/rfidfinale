import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import { api, setAccessToken } from "../api/client";

type AuthState = {
  access: string | null;
  refresh: string | null;
  login: (username: string, password: string) => Promise<void>;
  logout: () => void;
};

const AuthContext = createContext<AuthState | null>(null);

const ACCESS_KEY = "rfid_access";
const REFRESH_KEY = "rfid_refresh";

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [access, setAccess] = useState<string | null>(localStorage.getItem(ACCESS_KEY));
  const [refresh, setRefresh] = useState<string | null>(localStorage.getItem(REFRESH_KEY));

  useEffect(() => setAccessToken(access), [access]);

  async function login(username: string, password: string) {
    const res = await api.post("/api/auth/token/", { username, password });
    const { access: a, refresh: r } = res.data;
    localStorage.setItem(ACCESS_KEY, a);
    localStorage.setItem(REFRESH_KEY, r);
    setAccess(a);
    setRefresh(r);
  }

  function logout() {
    localStorage.removeItem(ACCESS_KEY);
    localStorage.removeItem(REFRESH_KEY);
    setAccess(null);
    setRefresh(null);
    setAccessToken(null);
  }

  const value = useMemo(() => ({ access, refresh, login, logout }), [access, refresh]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("AuthProvider missing");
  return ctx;
}

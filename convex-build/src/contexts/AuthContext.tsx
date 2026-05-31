import { createContext, useContext, useState, type ReactNode } from "react";

export type Role = "superadmin" | "manager" | "admin" | "supervisor" | "technician" | "customer";

export interface AuthUser {
  role:           Role;
  name:           string;
  id:             string;
  email?:         string;
  organizationId?: string;
}

interface AuthContextType {
  user:            AuthUser | null;
  login:           (user: AuthUser) => void;
  logout:          () => void;
  isAuthenticated: boolean;
  isSuperAdmin:    boolean;
  isManager:       boolean;
}

const AuthContext = createContext<AuthContextType | null>(null);

const STORAGE_KEY = "tfpro_auth_user";

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      return stored ? (JSON.parse(stored) as AuthUser) : null;
    } catch {
      return null;
    }
  });

  function login(u: AuthUser) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(u));
    setUser(u);
  }

  function logout() {
    localStorage.removeItem(STORAGE_KEY);
    setUser(null);
  }

  const isSuperAdmin = user?.role === "superadmin";
  const isManager    = user?.role === "manager" || user?.role === "admin" || user?.role === "superadmin";

  return (
    <AuthContext.Provider value={{ user, login, logout, isAuthenticated: !!user, isSuperAdmin, isManager }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}

export function useOrgScope() {
  const { user } = useAuth();
  return { orgId: user?.organizationId as any };
}

export type Role = "manager" | "supervisor" | "technician" | "customer";

export interface SessionData {
  role: Role;
  employeeId?: number;
  customerId?: number;
  userName: string;
  userId: number;
}

const SESSION_KEY = "fc_session";

export function getSession(): SessionData | null {
  const data = localStorage.getItem(SESSION_KEY);
  if (!data) return null;
  try {
    return JSON.parse(data) as SessionData;
  } catch (e) {
    return null;
  }
}

export function setSession(session: SessionData) {
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

export function clearSession() {
  localStorage.removeItem(SESSION_KEY);
}

export function useSession() {
  return getSession();
}

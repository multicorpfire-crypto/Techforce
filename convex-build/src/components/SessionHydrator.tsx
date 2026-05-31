import { useEffect } from "react";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { useAuth } from "@/contexts/AuthContext";

/**
 * Silently enriches the stored auth session with organizationId if it's missing.
 * This handles users whose localStorage session pre-dates the org-scoping fix.
 * Renders nothing — place it once inside ConvexProvider + AuthProvider.
 */
export function SessionHydrator() {
  const { user, login } = useAuth();

  const shouldFetch = !!(user && !user.organizationId && user.email);

  const dbUser = useQuery(
    api.users._getByEmail,
    shouldFetch ? { email: user!.email! } : "skip"
  );

  useEffect(() => {
    if (dbUser && (dbUser as any).organizationId && user && !user.organizationId) {
      login({
        ...user,
        organizationId: String((dbUser as any).organizationId),
      });
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [(dbUser as any)?.organizationId]);

  return null;
}

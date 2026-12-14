import { useEffect } from "react";
import { useSession } from "@/hooks/useSession";

/** Sends signed-out visitors to sign-in and wrong-role users to their own area. */
export function useRequireUser(role?: "customer" | "staff") {
  const { user, loading } = useSession();

  useEffect(() => {
    if (loading) return;
    if (!user) {
      const next = encodeURIComponent(window.location.pathname + window.location.search);
      window.location.replace(`/login?next=${next}`);
      return;
    }
    if (role && user.role !== role) {
      window.location.replace(user.role === "staff" ? "/ops" : "/dashboard");
    }
  }, [loading, role, user]);

  return { user, loading };
}

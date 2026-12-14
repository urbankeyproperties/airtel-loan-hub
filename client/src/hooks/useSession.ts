import { useCallback } from "react";
import { trpc } from "@/lib/trpc";
import { setStoredToken } from "@/lib/session";

export function useSession() {
  const utils = trpc.useUtils();

  const meQuery = trpc.auth.me.useQuery(undefined, {
    retry: false,
    refetchOnWindowFocus: false,
    staleTime: 15_000,
  });

  const login = trpc.auth.login.useMutation({
    onSuccess: (data) => {
      setStoredToken(data.token);
      utils.auth.me.setData(undefined, data.user);
      utils.invalidate();
    },
  });

  const register = trpc.auth.register.useMutation({
    onSuccess: (data) => {
      setStoredToken(data.token);
      utils.auth.me.setData(undefined, data.user);
      utils.invalidate();
    },
  });

  const logoutMutation = trpc.auth.logout.useMutation({
    onSettled: () => {
      setStoredToken(null);
      utils.auth.me.setData(undefined, null);
      utils.invalidate();
    },
  });

  const logout = useCallback(() => {
    logoutMutation.mutate();
  }, [logoutMutation]);

  return {
    user: meQuery.data ?? null,
    loading: meQuery.isLoading,
    login,
    register,
    logout,
    logoutPending: logoutMutation.isPending,
  };
}

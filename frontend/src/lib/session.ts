import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { ApiError, apiGet, apiPost } from "@/lib/api";
import { queryClient } from "@/lib/queryClient";
import type { AdminUser } from "@/lib/types";

/** Call after a successful login: drop any cache from a previous account. */
export function beginSession() {
  queryClient.clear();
}

/** Every sign-out goes through here: clear server session AND the react-query cache. */
export async function endSession() {
  try {
    await apiPost("/auth/logout");
  } finally {
    queryClient.clear();
  }
}

export const meQuery = {
  queryKey: ["me"],
  queryFn: () => apiGet<AdminUser>("/auth/me"),
  retry: false,
} as const;

/** Redirect to /login only on a real 401 — a missing backend (static preview) keeps the shell. */
export function useRequireAuth() {
  const navigate = useNavigate();
  const me = useQuery(meQuery);
  const unauthorized = me.error instanceof ApiError && me.error.status === 401;
  useEffect(() => {
    if (unauthorized) navigate("/login", { replace: true });
  }, [unauthorized, navigate]);
  return me;
}

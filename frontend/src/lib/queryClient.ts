import { QueryClient } from "@tanstack/react-query";
import { ApiError } from "@/lib/api";

// Exported so lib/session can wipe it at session boundaries — cached data outlives logout.
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // never retry auth/not-found errors; retry transient failures once
      retry: (count, error) =>
        !(error instanceof ApiError && [401, 403, 404].includes(error.status)) && count < 1,
      refetchOnWindowFocus: false,
    },
  },
});

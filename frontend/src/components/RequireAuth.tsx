import { Outlet } from "react-router-dom";
import { Wifi } from "lucide-react";
import { ApiError } from "@/lib/api";
import { useRequireAuth } from "@/lib/session";

/**
 * Route gate: protected pages mount (and start fetching) only after the session check.
 * A 401 redirects to /login; a missing backend (static preview) still renders the pages partially.
 */
export default function RequireAuth() {
  const me = useRequireAuth();
  const unauthorized = me.error instanceof ApiError && me.error.status === 401;
  if (me.data || (me.isError && !unauthorized)) return <Outlet />;
  return (
    <div className="flex min-h-svh items-center justify-center bg-background" data-testid="session-loading">
      <Wifi className="animate-signal size-8 text-sky-600" />
    </div>
  );
}

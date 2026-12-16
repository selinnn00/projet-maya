import type { ReactNode } from "react";
import { Navigate } from "react-router";
import { useSession } from "../../lib/useSession";

/** Shows its children only to a signed-in user; otherwise sends them to /login. */
export function RequireSession({ children }: { children: ReactNode }) {
  const { session, loading } = useSession();

  if (loading) return null;
  if (!session) return <Navigate to="/login" replace />;
  return children;
}

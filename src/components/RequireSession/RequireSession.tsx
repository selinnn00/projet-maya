import type { ReactNode } from "react";
import { Navigate } from "react-router";
import { readFirstName } from "../../lib/firstName";
import { useSession } from "../../lib/useSession";

type Props = {
  children: ReactNode;
  /** Set on /welcome itself, where the first name is being asked. */
  allowMissingFirstName?: boolean;
};

/**
 * Shows its children only to a signed-in user; otherwise sends them to /login.
 * A signed-in user without a first name is sent to /welcome first.
 */
export function RequireSession({ children, allowMissingFirstName = false }: Props) {
  const { session, loading } = useSession();

  if (loading) return null;
  if (!session) return <Navigate to="/login" replace />;
  if (!allowMissingFirstName && !readFirstName(session.user.user_metadata)) {
    return <Navigate to="/welcome" replace />;
  }
  return children;
}

import type { Session } from "@supabase/supabase-js";
import { useEffect, useState } from "react";
import { supabase } from "./supabase";

type SessionState = {
  session: Session | null;
  /** True until the stored session has been read. */
  loading: boolean;
};

/** Current Supabase session, updated live on sign-in, sign-out and token refresh. */
export function useSession(): SessionState {
  const [state, setState] = useState<SessionState>({ session: null, loading: true });

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setState({ session: data.session, loading: false });
    });

    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      setState({ session, loading: false });
    });

    return () => data.subscription.unsubscribe();
  }, []);

  return state;
}

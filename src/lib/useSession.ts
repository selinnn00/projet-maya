import type { Session } from "@supabase/supabase-js";
import { useSyncExternalStore } from "react";
import { clearCache } from "./cache";
import { readLanguage, setLanguage } from "./i18n";
import { supabase } from "./supabase";

type SessionState = {
  session: Session | null;
  /** True until the stored session has been read (only on the app's first screen). */
  loading: boolean;
};

// One session shared by every screen: read once, then kept up to date. Changing
// page no longer waits for the session to be read again (no blank flash).
let state: SessionState = { session: null, loading: true };
const listeners = new Set<() => void>();
let started = false;

function setSession(session: Session | null) {
  // Another account (or none): forget the data kept for the previous one.
  if (state.session?.user.id !== session?.user.id) clearCache();
  // The language chosen in Réglages, saved on the account (none chosen yet: keep the phone's).
  const language = readLanguage(session?.user.user_metadata);
  if (language) setLanguage(language);
  state = { session, loading: false };
  listeners.forEach((listener) => listener());
}

function start() {
  if (started) return;
  started = true;
  supabase.auth.getSession().then(({ data }) => setSession(data.session));
  supabase.auth.onAuthStateChange((_event, session) => setSession(session));
}

function subscribe(listener: () => void): () => void {
  start();
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot(): SessionState {
  return state;
}

/** Current Supabase session, updated live on sign-in, sign-out and token refresh. */
export function useSession(): SessionState {
  return useSyncExternalStore(subscribe, getSnapshot);
}

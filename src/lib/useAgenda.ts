import { useCallback, useEffect, useState } from "react";
import { fetchAgenda, subscribeToAgenda, type AgendaData } from "./agenda";
import { CACHE_KEYS, readCache, writeCache } from "./cache";

export type AgendaState = { status: "loading" } | { status: "error" } | ({ status: "ready" } & AgendaData);

/**
 * Every dated event of the cat except meals, kept up to date: reloaded when someone
 * changes one (Realtime) and when the app comes back to the screen.
 * Coming back to a screen shows the last loaded data at once, then refreshes it.
 */
export function useAgenda(catId: string | undefined) {
  const [state, setState] = useState<AgendaState>({ status: "loading" });
  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((value) => value + 1), []);

  useEffect(() => {
    if (!catId) return;
    let cancelled = false;
    fetchAgenda(catId)
      .then((data) => {
        writeCache(CACHE_KEYS.agenda(catId), data);
        if (!cancelled) setState({ status: "ready", ...data });
      })
      .catch(() => {
        // Keep showing the last data if a later reload fails (e.g. brief network loss).
        if (!cancelled) setState((previous) => (previous.status === "ready" ? previous : { status: "error" }));
      });
    return () => {
      cancelled = true;
    };
  }, [catId, version]);

  useEffect(() => (catId ? subscribeToAgenda(catId, reload) : undefined), [catId, reload]);

  // An app added to the Home Screen is often resumed rather than reopened.
  useEffect(() => {
    function onVisible() {
      if (document.visibilityState === "visible") reload();
    }
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [reload]);

  // Until this load is done, the last data loaded (on any screen) is shown.
  const cached = catId && state.status !== "ready" ? readCache<AgendaData>(CACHE_KEYS.agenda(catId)) : undefined;
  return { state: cached ? ({ status: "ready", ...cached } as const) : state, reload };
}

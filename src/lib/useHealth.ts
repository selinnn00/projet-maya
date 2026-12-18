import { useCallback, useEffect, useState } from "react";
import { fetchCareRecords, subscribeToHealth, type CareRecord } from "./health";

export type HealthState = { status: "loading" } | { status: "error" } | { status: "ready"; records: CareRecord[] };

/**
 * Every vaccine and deworming of the cat, kept up to date: reloaded when someone
 * records one (Realtime) and when the app comes back to the screen.
 */
export function useHealth(catId: string | undefined) {
  const [state, setState] = useState<HealthState>({ status: "loading" });
  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((value) => value + 1), []);

  useEffect(() => {
    if (!catId) return;
    let cancelled = false;
    fetchCareRecords(catId)
      .then((records) => {
        if (!cancelled) setState({ status: "ready", records });
      })
      .catch(() => {
        // Keep showing the last data if a later reload fails (e.g. brief network loss).
        if (!cancelled) setState((previous) => (previous.status === "ready" ? previous : { status: "error" }));
      });
    return () => {
      cancelled = true;
    };
  }, [catId, version]);

  useEffect(() => (catId ? subscribeToHealth(catId, reload) : undefined), [catId, reload]);

  // An app added to the Home Screen is often resumed rather than reopened.
  useEffect(() => {
    function onVisible() {
      if (document.visibilityState === "visible") reload();
    }
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [reload]);

  return { state, reload };
}

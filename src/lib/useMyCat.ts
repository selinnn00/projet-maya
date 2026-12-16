import { useEffect, useState } from "react";
import { CACHE_KEYS, readCache, writeCache } from "./cache";
import { fetchMyCat, type Cat } from "./cat";

export type MyCatState =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; cat: Cat | null };

/**
 * The signed-in user's cat. `cat` is null if they are not a member yet.
 * Shows the last loaded cat at once, then refreshes it in the background.
 */
export function useMyCat(): MyCatState {
  const [state, setState] = useState<MyCatState>(() => {
    const cached = readCache<Cat | null>(CACHE_KEYS.myCat);
    return cached === undefined ? { status: "loading" } : { status: "ready", cat: cached };
  });

  useEffect(() => {
    let cancelled = false;
    fetchMyCat()
      .then((cat) => {
        writeCache(CACHE_KEYS.myCat, cat);
        if (!cancelled) setState({ status: "ready", cat });
      })
      .catch(() => {
        // Keep showing the last loaded cat if the refresh fails (e.g. brief network loss).
        if (!cancelled) setState((previous) => (previous.status === "ready" ? previous : { status: "error" }));
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return state;
}

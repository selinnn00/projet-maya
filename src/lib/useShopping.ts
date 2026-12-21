import { useCallback, useEffect, useState } from "react";
import { CACHE_KEYS, readCache, writeCache } from "./cache";
import { dayBounds } from "./meals";
import { buildShoppingList, fetchShoppingData, subscribeToShopping, type ShoppingEntry } from "./shopping";
import { fetchFoodStocks, type FoodStock } from "./stock";

export type ShoppingState =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; foods: FoodStock[]; entries: ShoppingEntry[] };

/**
 * The foods' stock and the shopping list, loaded together (the list's automatic
 * items come from the stock). Kept up to date: reloaded when someone changes the
 * list or the stock (Realtime), when the app comes back to the screen, and at
 * midnight, when yesterday's purchases leave the list.
 * Coming back to a screen shows the last loaded data at once, then refreshes it.
 */
export function useShopping(catId: string | undefined, myUserId: string | undefined, now: Date) {
  const dayStart = dayBounds(now).start.getTime();
  const [state, setState] = useState<ShoppingState>({ status: "loading" });
  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((value) => value + 1), []);

  useEffect(() => {
    if (!catId || !myUserId) return;
    let cancelled = false;
    const today = new Date();
    Promise.all([fetchFoodStocks(catId, today), fetchShoppingData(catId, today)])
      .then(([foods, data]) => {
        if (cancelled) return;
        const entries = buildShoppingList(data.rows, foods, data.firstNames, myUserId, today);
        writeCache(CACHE_KEYS.shopping(catId, dayStart), { foods, entries });
        setState({ status: "ready", foods, entries });
      })
      .catch(() => {
        // Keep showing the last list if a later reload fails (e.g. brief network loss).
        if (!cancelled) setState((previous) => (previous.status === "ready" ? previous : { status: "error" }));
      });
    return () => {
      cancelled = true;
    };
  }, [catId, myUserId, dayStart, version]);

  useEffect(() => (catId ? subscribeToShopping(catId, reload) : undefined), [catId, reload]);

  // An app added to the Home Screen is often resumed rather than reopened.
  useEffect(() => {
    function onVisible() {
      if (document.visibilityState === "visible") reload();
    }
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [reload]);

  // Until this load is done, the last data loaded today (on any screen) is shown.
  // The signed-in account is part of it ("Acheté par toi"): the cache is cleared when it changes.
  const cached =
    catId && state.status !== "ready"
      ? readCache<{ foods: FoodStock[]; entries: ShoppingEntry[] }>(CACHE_KEYS.shopping(catId, dayStart))
      : undefined;
  return { state: cached ? ({ status: "ready", ...cached } as const) : state, reload };
}

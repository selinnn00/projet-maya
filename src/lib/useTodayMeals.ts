import { useCallback, useEffect, useState } from "react";
import { CACHE_KEYS, readCache, writeCache } from "./cache";
import { dayBounds, fetchTodayMeals, subscribeToMeals, type TodayMeal } from "./meals";

export type TodayMealsState =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; meals: TodayMeal[] };

/**
 * Today's meals, kept up to date: reloaded when someone checks a meal (Realtime),
 * when the app comes back to the screen, and at midnight (new day).
 * Coming back to Accueil shows the last loaded list at once, then refreshes it.
 */
export function useTodayMeals(catId: string, myUserId: string, now: Date) {
  const dayStart = dayBounds(now).start.getTime();
  const cacheKey = CACHE_KEYS.todayMeals(catId, dayStart);
  const [state, setState] = useState<TodayMealsState>(() => {
    const cached = readCache<TodayMeal[]>(cacheKey);
    return cached ? { status: "ready", meals: cached } : { status: "loading" };
  });
  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((value) => value + 1), []);

  useEffect(() => {
    let cancelled = false;
    fetchTodayMeals(catId, myUserId, new Date(dayStart))
      .then((meals) => {
        writeCache(cacheKey, meals);
        if (!cancelled) setState({ status: "ready", meals });
      })
      .catch(() => {
        // Keep showing the last list if a later reload fails (e.g. brief network loss).
        if (!cancelled) setState((previous) => (previous.status === "ready" ? previous : { status: "error" }));
      });
    return () => {
      cancelled = true;
    };
  }, [catId, myUserId, dayStart, cacheKey, version]);

  useEffect(() => subscribeToMeals(catId, reload), [catId, reload]);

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

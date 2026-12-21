// Last loaded data, kept in memory while the app is open, so a screen shows it at
// once when you come back to it, then refreshes it quietly in the background.
// Never written to disk; cleared when the signed-in account changes.

const store = new Map<string, unknown>();

/** The last value saved under `key`, or undefined if there is none yet. */
export function readCache<T>(key: string): T | undefined {
  return store.get(key) as T | undefined;
}

export function writeCache<T>(key: string, value: T): void {
  store.set(key, value);
}

/** Forgets every value whose key starts with `prefix` (e.g. "meals:" after a plan change). */
export function forgetCache(prefix: string): void {
  for (const key of [...store.keys()]) {
    if (key.startsWith(prefix)) store.delete(key);
  }
}

/** Forgets everything (sign-out or another account). */
export function clearCache(): void {
  store.clear();
}

/** Cache keys, in one place so screens and prefetches agree. */
export const CACHE_KEYS = {
  myCat: "my-cat",
  emergency: "emergency",
  todayMeals: (catId: string, dayStart: number) => `meals:${catId}:${dayStart}`,
  agenda: (catId: string) => `agenda:${catId}`,
  shopping: (catId: string, dayStart: number) => `shopping:${catId}:${dayStart}`,
} as const;

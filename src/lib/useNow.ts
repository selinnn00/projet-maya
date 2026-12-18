import { useEffect, useState } from "react";
import { msUntilNextMinute } from "./dateTime";

/**
 * Current time, updated exactly when the minute changes (no page reload needed),
 * and again when the app comes back on screen (a phone may pause timers).
 */
export function useNow(): Date {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;

    function scheduleNextTick() {
      timer = setTimeout(() => {
        setNow(new Date());
        scheduleNextTick();
      }, msUntilNextMinute(new Date()));
    }

    function onVisible() {
      if (document.visibilityState !== "visible") return;
      setNow(new Date());
      clearTimeout(timer);
      scheduleNextTick();
    }

    scheduleNextTick();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  return now;
}

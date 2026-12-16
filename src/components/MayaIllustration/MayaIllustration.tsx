import { useEffect, useState } from "react";
import { getSlotAt } from "../../lib/illustration";
import styles from "./MayaIllustration.module.css";

/** Maya's pose for the current time of day; refreshes every minute. */
export function MayaIllustration() {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(timer);
  }, []);

  const slot = getSlotAt(now);

  return <img className={styles.illustration} src={slot.image} alt={`Maya : ${slot.label}`} />;
}

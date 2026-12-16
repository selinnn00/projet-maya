import { getSlotAt } from "../../lib/illustration";
import { useNow } from "../../lib/useNow";
import styles from "./MayaIllustration.module.css";

/** Maya's pose for the current time of day; refreshes every minute. */
export function MayaIllustration() {
  const slot = getSlotAt(useNow());

  return <img className={styles.illustration} src={slot.image} alt={`Maya : ${slot.label}`} />;
}

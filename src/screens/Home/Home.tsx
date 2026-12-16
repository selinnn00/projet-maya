import { useEffect } from "react";
import { Link } from "react-router";
import { MayaIllustration } from "../../components/MayaIllustration/MayaIllustration";
import { MealList } from "../../components/MealList/MealList";
import { CAT_MESSAGES, formatCatAge } from "../../lib/cat";
import { formatClock, formatToday } from "../../lib/dateTime";
import { prefetchEmergencyInfo } from "../../lib/emergency";
import { readFirstName } from "../../lib/firstName";
import { formatGreeting } from "../../lib/greeting";
import { getSlotAt } from "../../lib/illustration";
import { useMyCat } from "../../lib/useMyCat";
import { useNow } from "../../lib/useNow";
import { useSession } from "../../lib/useSession";
import styles from "./Home.module.css";

/** Accueil: greeting, Maya for the time of day, today's meals. */
export function Home() {
  const { session } = useSession();
  const now = useNow();
  const myCat = useMyCat();
  const firstName = readFirstName(session?.user.user_metadata);
  const slot = getSlotAt(now);
  const cat = myCat.status === "ready" ? myCat.cat : null;
  const age = cat ? formatCatAge(cat.birth_date, now) : null;
  const catId = cat?.id;

  // Loads the Urgence page in advance, so it opens at once if it is ever needed.
  useEffect(() => {
    if (catId) prefetchEmergencyInfo();
  }, [catId]);

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <div className={styles.headline}>
          <h1 className={styles.greeting}>{formatGreeting(now, firstName)}</h1>
          <p className={styles.today}>
            {formatToday(now)} · <time>{formatClock(now)}</time>
          </p>
        </div>
        <Link className={styles.emergency} to="/emergency" viewTransition>
          Urgence
        </Link>
      </header>

      <section className={styles.hero}>
        <MayaIllustration />
        {cat && (
          <p className={styles.catName}>
            {cat.name}
            {age && <span className={styles.age}> · {age}</span>}
          </p>
        )}
        <p className={styles.moment}>{slot.label}</p>
      </section>

      {myCat.status === "error" && <p className={styles.message}>{CAT_MESSAGES.loadFailed}</p>}
      {myCat.status === "ready" && !cat && <p className={styles.message}>{CAT_MESSAGES.noAccess}</p>}
      {cat && session && <MealList catId={cat.id} myUserId={session.user.id} now={now} />}
    </main>
  );
}

import { useEffect } from "react";
import { Link } from "react-router";
import { MayaIllustration } from "../../components/MayaIllustration/MayaIllustration";
import { MealList } from "../../components/MealList/MealList";
import { appointmentReminders, careRecords, hasAppointmentFor } from "../../lib/agenda";
import { CAT_MESSAGES } from "../../lib/cat";
import { formatClock, formatToday, toLocalDateString } from "../../lib/dateTime";
import { prefetchEmergencyInfo } from "../../lib/emergency";
import { readFirstName } from "../../lib/firstName";
import { formatGreeting } from "../../lib/greeting";
import { CARE_KINDS, careReminder, careStatus } from "../../lib/health";
import { countToBuy, outOfStockLabel, toBuyWords } from "../../lib/shopping";
import { useAgenda } from "../../lib/useAgenda";
import { useMyCat } from "../../lib/useMyCat";
import { useNow } from "../../lib/useNow";
import { useSession } from "../../lib/useSession";
import { useShopping } from "../../lib/useShopping";
import styles from "./Home.module.css";
import { t } from "../../lib/i18n";

/** Syringe (line icon; drawing from Tabler Icons, MIT), before a vaccine reminder. */
function SyringeIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="20"
      height="20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M17 3l4 4M19 5l-4.5 4.5M11.5 6.5l6 6M16.5 11.5L10 18H6v-4l6.5-6.5M7.5 12.5L9 14M10.5 9.5L12 11M3 21l3-3" />
    </svg>
  );
}

/** Pill (line icon; drawing from Tabler Icons, MIT), before a deworming reminder. */
function PillIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="20"
      height="20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M4.5 12.5l8-8a4.95 4.95 0 0 1 7 7l-8 8a4.95 4.95 0 0 1-7-7M8.5 8.5l7 7" />
    </svg>
  );
}

/** Calendar (line icon; drawing from Tabler Icons, MIT), before an appointment. */
function CalendarIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="20"
      height="20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M4 7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zM16 3v4M8 3v4M4 11h16" />
    </svg>
  );
}

/** Accueil: greeting, Maya for the time of day, stock and health reminders, today's meals. */
export function Home() {
  const { session } = useSession();
  const now = useNow();
  const myCat = useMyCat();
  const firstName = readFirstName(session?.user.user_metadata);
  const cat = myCat.status === "ready" ? myCat.cat : null;
  const catId = cat?.id;
  const { state: shopping } = useShopping(catId, session?.user.id, now);
  const emptyFoods = shopping.status === "ready" ? shopping.foods.filter((food) => food.status.known && food.status.level === "empty") : [];
  const toBuy = shopping.status === "ready" ? countToBuy(shopping.entries) : 0;
  const { state: agenda } = useAgenda(catId);
  const today = toLocalDateString(now);
  const events = agenda.status === "ready" ? agenda.events : [];
  const records = careRecords(events);
  // An appointment booked for a care replaces its reminder: one line per subject.
  const careReminders = CARE_KINDS.filter((kind) => !hasAppointmentFor(events, kind, today))
    .map((kind) => careStatus(records, kind, today))
    .filter((status) => careReminder(status));

  // Loads the Urgence page in advance, so it opens at once if it is ever needed.
  useEffect(() => {
    if (catId) prefetchEmergencyInfo();
  }, [catId]);

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <h1 className={styles.greeting}>{formatGreeting(now, firstName)}</h1>
        <Link className={styles.emergency} to="/emergency" viewTransition>
          {t("Urgence")}
        </Link>
      </header>

      <section className={styles.hero}>
        <MayaIllustration />
        {cat && <p className={styles.catName}>{cat.name}</p>}
        <p className={styles.today}>
          {formatToday(now)} · <time>{formatClock(now)}</time>
        </p>
      </section>

      {myCat.status === "error" && <p className={styles.message}>{CAT_MESSAGES.loadFailed}</p>}
      {myCat.status === "ready" && !cat && <p className={styles.message}>{CAT_MESSAGES.noAccess}</p>}
      {emptyFoods.map((food) => (
        <Link key={food.productId} className={styles.outOfStock} to="/stock" viewTransition role="alert">
          {outOfStockLabel(food.label)}
        </Link>
      ))}
      {toBuy > 0 && (
        <Link className={styles.toBuy} to="/stock" viewTransition>
          <span className={styles.toBuyCount}>{toBuy}</span>
          {toBuyWords(toBuy)}
        </Link>
      )}
      {appointmentReminders(events, today).map((reminder) => (
        <Link key={reminder.id} className={styles.care} to="/agenda" viewTransition>
          <CalendarIcon />
          {reminder.text}
        </Link>
      ))}
      {careReminders.map((status) => (
        <Link
          key={status.kind}
          className={`${styles.care} ${status.level === "late" ? styles.careLate : ""}`}
          to="/health"
          viewTransition
        >
          {status.kind === "vaccine" ? <SyringeIcon /> : <PillIcon />}
          {careReminder(status)}
        </Link>
      ))}
      {cat && session && <MealList catId={cat.id} myUserId={session.user.id} now={now} />}
    </main>
  );
}

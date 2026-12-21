import { useState } from "react";
import {
  checkMeal,
  formatMealTime,
  formatQuantity,
  MEAL_MESSAGES,
  uncheckMeal,
  type TodayMeal,
} from "../../lib/meals";
import { useTodayMeals } from "../../lib/useTodayMeals";
import styles from "./MealList.module.css";
import { t } from "../../lib/i18n";

type Props = {
  catId: string;
  myUserId: string;
  now: Date;
};

/** Small fish (line icon, current text color; drawing from Tabler Icons, MIT). */
function FishIcon() {
  return (
    <svg
      className={styles.icon}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M16.69 7.44a6.97 6.97 0 0 0-1.69 4.56c0 1.75.64 3.35 1.7 4.57" />
      <path d="M2 9.5c7.72 8.65 14.75 10.27 20 2.5c-5.25-7.76-12.28-6.14-20 2.5" />
      <path d="M18 11v.01" />
      <path d="M11.5 10.5c-.67 1-.67 2 0 3" />
    </svg>
  );
}

/** "Repas du jour": today's planned meals, each with a fish button; a given meal shows who gave it. */
export function MealList({ catId, myUserId, now }: Props) {
  const { state, reload } = useTodayMeals(catId, myUserId, now);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function toggle(meal: TodayMeal) {
    setBusyId(meal.id);
    setError(null);
    const message = meal.check ? await uncheckMeal(meal.check.eventId) : await checkMeal(catId, meal.id);
    setBusyId(null);
    if (message) setError(message);
    reload();
  }

  return (
    <section className={styles.card} aria-labelledby="meals-title">
      <h2 id="meals-title" className={styles.title}>
        {t("Repas du jour")}
      </h2>

      {state.status === "loading" && <p className={styles.muted}>{t("Chargement…")}</p>}
      {state.status === "error" && <p className={styles.error}>{MEAL_MESSAGES.loadFailed}</p>}
      {state.status === "ready" && state.meals.length === 0 && <p className={styles.muted}>{MEAL_MESSAGES.none}</p>}

      {state.status === "ready" && state.meals.length > 0 && (
        <ul className={styles.list}>
          {state.meals.map((meal) => {
            const time = formatMealTime(meal.timeOfDay);
            return (
              <li key={meal.id} className={styles.row}>
                <span className={styles.time}>{time}</span>
                <span className={styles.meal}>
                  {meal.label}
                  <span className={styles.quantity}>{formatQuantity(meal.quantity, meal.unit)}</span>
                </span>
                <button
                  type="button"
                  className={meal.check ? `${styles.toggle} ${styles.checked}` : styles.toggle}
                  aria-pressed={meal.check !== null}
                  aria-label={
                    meal.check
                      ? meal.check.byName
                        ? t("Repas de {time} donné par {name}, toucher pour annuler", { time, name: meal.check.byName })
                        : t("Repas de {time} donné, toucher pour annuler", { time })
                      : t("Donner le repas de {time}", { time })
                  }
                  disabled={busyId === meal.id}
                  onClick={() => void toggle(meal)}
                >
                  {meal.check ? <span>{meal.check.byName ?? t("Donné")}</span> : <FishIcon />}
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {error && <p className={styles.error}>{error}</p>}
    </section>
  );
}

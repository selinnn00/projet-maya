import { useCallback, useEffect, useState } from "react";
import { BackLink } from "../../components/BackLink/BackLink";
import { BottomSheet } from "../../components/BottomSheet/BottomSheet";
import { MealEditor } from "../../components/MealEditor/MealEditor";
import { CAT_MESSAGES } from "../../lib/cat";
import {
  FEEDING_MESSAGES,
  addMeal,
  deleteMeal,
  fetchFoodGroups,
  formatDailyTotal,
  updateMeal,
  type FoodGroup,
  type PlannedMeal,
} from "../../lib/feeding";
import { formatMealTime, formatQuantity } from "../../lib/meals";
import { useMyCat } from "../../lib/useMyCat";
import styles from "./Feeding.module.css";
import { t } from "../../lib/i18n";

type LoadState = { status: "loading" } | { status: "error" } | { status: "ready"; groups: FoodGroup[] };

/** What the panel is showing: a meal to change, or a new meal for a food. */
type Editing = { group: FoodGroup; meal: PlannedMeal | null } | null;

/** Alimentation: the meal plan by food, with daily totals; tap a meal to change it. */
export function Feeding() {
  const myCat = useMyCat();
  const catId = myCat.status === "ready" ? myCat.cat?.id : undefined;
  const [state, setState] = useState<LoadState>({ status: "loading" });
  const [version, setVersion] = useState(0);
  const [editing, setEditing] = useState<Editing>(null);
  const reload = useCallback(() => setVersion((value) => value + 1), []);

  useEffect(() => {
    if (!catId) return;
    let cancelled = false;
    fetchFoodGroups(catId)
      .then((groups) => {
        if (!cancelled) setState({ status: "ready", groups });
      })
      .catch(() => {
        if (!cancelled) setState((previous) => (previous.status === "ready" ? previous : { status: "error" }));
      });
    return () => {
      cancelled = true;
    };
  }, [catId, version]);

  function closePanel() {
    setEditing(null);
  }

  function savedOrDeleted() {
    setEditing(null);
    reload();
  }

  return (
    <main className={styles.page}>
      <BackLink to="/more" />
      <h1 className={styles.title}>{t("Alimentation")}</h1>

      {myCat.status === "error" && <p className={styles.error}>{CAT_MESSAGES.loadFailed}</p>}
      {myCat.status === "ready" && !myCat.cat && <p className={styles.muted}>{CAT_MESSAGES.noAccess}</p>}
      {catId && state.status === "loading" && <p className={styles.muted}>{t("Chargement…")}</p>}
      {state.status === "error" && (
        <p className={styles.error} role="alert">
          {FEEDING_MESSAGES.loadFailed}
        </p>
      )}
      {state.status === "ready" && state.groups.length === 0 && (
        <p className={styles.muted}>{FEEDING_MESSAGES.noFood}</p>
      )}

      {state.status === "ready" &&
        state.groups.map((group) => (
          <section key={group.productId} className={styles.card} aria-label={group.label}>
            <header className={styles.cardHeader}>
              <div>
                <h2 className={styles.cardTitle}>{group.label}</h2>
                {group.productName !== group.label && <p className={styles.product}>{group.productName}</p>}
              </div>
              <p className={styles.total}>{formatDailyTotal(group.dailyTotal, group.unit)}</p>
            </header>

            {group.meals.length === 0 ? (
              <p className={styles.muted}>{FEEDING_MESSAGES.noMeal}</p>
            ) : (
              <ul className={styles.list}>
                {group.meals.map((meal) => (
                  <li key={meal.id}>
                    <button
                      type="button"
                      className={styles.row}
                      onClick={() => setEditing({ group, meal })}
                      aria-label={t("Modifier le repas de {time}", { time: formatMealTime(meal.timeOfDay) })}
                    >
                      <span className={styles.time}>{formatMealTime(meal.timeOfDay)}</span>
                      <span className={styles.quantity}>{formatQuantity(meal.quantity, group.unit)}</span>
                      <span className={styles.chevron} aria-hidden="true">
                        ›
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}

            <button type="button" className={styles.add} onClick={() => setEditing({ group, meal: null })}>
              + {t("Ajouter un repas")}
            </button>
          </section>
        ))}

      <BottomSheet
        open={editing !== null}
        title={editing ? `${editing.meal ? t("Modifier") : t("Ajouter")} · ${editing.group.label}` : ""}
        onClose={closePanel}
      >
        {editing && (
          <MealEditor
            key={editing.meal?.id ?? `new-${editing.group.productId}`}
            unit={editing.group.unit}
            initial={
              editing.meal
                ? { time: formatMealTime(editing.meal.timeOfDay), quantity: editing.meal.quantity }
                : null
            }
            onSave={(time, quantity) =>
              editing.meal
                ? updateMeal(
                    {
                      id: editing.meal.id,
                      productId: editing.group.productId,
                      previousQuantity: editing.meal.quantity,
                    },
                    time,
                    quantity,
                  )
                : addMeal(editing.group.productId, time, quantity)
            }
            onDelete={editing.meal ? deleteMeal.bind(null, editing.meal.id, editing.group.productId) : undefined}
            onDone={savedOrDeleted}
          />
        )}
      </BottomSheet>
    </main>
  );
}

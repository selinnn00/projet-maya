// Today's meals on the home screen: the meal plan (meal_schedule) merged with the
// meals someone checked today (event rows of type "meal"). Checking is optional:
// an unchecked meal changes nothing (no reminder, no effect on stock).

import { supabase } from "./supabase";
import { formatNumber, t, translated } from "./i18n";

export type MealUnit = "g" | "pouch";

/** One active row of the meal plan, with its product. */
export type ScheduledMeal = {
  id: string;
  /** "HH:MM:SS", as Postgres returns a time. */
  timeOfDay: string;
  quantity: number;
  /** Short name shown on the home screen ("Croquettes", "Pâtée"). */
  label: string;
  unit: MealUnit;
};

/** A "meal" event checked today, linked to its schedule row. */
export type MealCheck = {
  eventId: string;
  mealScheduleId: string;
  authorId: string | null;
};

export type TodayMeal = ScheduledMeal & {
  check: {
    eventId: string;
    /** First name of whoever checked it, null if unknown. */
    byName: string | null;
    byMe: boolean;
  } | null;
};

export const MEAL_MESSAGES = translated({
  loadFailed: "Impossible de charger les repas.",
  saveFailed: "Impossible d'enregistrer. Réessaie.",
  none: "Aucun repas prévu pour l'instant.",
});

/** Local midnight of the given day and of the next one (the phone's "today"). */
export function dayBounds(now: Date): { start: Date; end: Date } {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  return { start, end };
}

/**
 * Merges the plan with today's checks, sorted by time. If a meal was checked
 * twice (two people at the same moment), the first check is kept.
 */
export function buildTodayMeals(
  schedules: ScheduledMeal[],
  checks: MealCheck[],
  firstNames: ReadonlyMap<string, string | null>,
  myUserId: string,
): TodayMeal[] {
  const checkBySchedule = new Map<string, MealCheck>();
  for (const check of checks) {
    if (!checkBySchedule.has(check.mealScheduleId)) checkBySchedule.set(check.mealScheduleId, check);
  }

  return [...schedules]
    .sort((a, b) => a.timeOfDay.localeCompare(b.timeOfDay))
    .map((meal) => {
      const check = checkBySchedule.get(meal.id);
      return {
        ...meal,
        check: check
          ? {
              eventId: check.eventId,
              byName: check.authorId ? (firstNames.get(check.authorId) ?? null) : null,
              byMe: check.authorId === myUserId,
            }
          : null,
      };
    });
}

/** "12:00:00" -> "12:00". */
export function formatMealTime(timeOfDay: string): string {
  return timeOfDay.slice(0, 5);
}

const POUCH_FRACTIONS = new Map<number, string>([
  [0.25, "¼"],
  [0.5, "½"],
  [0.75, "¾"],
]);

/** "10 g", "¼ sachet", "½ sachet", "1 sachet", "2 sachets", "1,5 sachet". */
export function formatQuantity(quantity: number, unit: MealUnit): string {
  const amount = formatNumber(quantity, { maximumFractionDigits: 2 });
  if (unit === "g") return `${amount} g`;
  const fraction = POUCH_FRACTIONS.get(quantity);
  if (fraction) return t("{amount} sachet", { amount: fraction });
  return quantity >= 2 ? t("{amount} sachets", { amount }) : t("{amount} sachet", { amount });
}

const CATEGORY_LABELS: Readonly<Record<string, string>> = translated({
  kibble: "Croquettes",
  wet_food: "Pâtée",
});

/** Short home screen name from the product category; the full product name otherwise. */
export function mealLabel(category: string, productName: string): string {
  return CATEGORY_LABELS[category] ?? productName;
}

function toMealUnit(value: string): MealUnit {
  return value === "pouch" ? "pouch" : "g";
}

/** Loads today's meals for a cat. Throws on network errors. */
export async function fetchTodayMeals(catId: string, myUserId: string, now: Date): Promise<TodayMeal[]> {
  const { start, end } = dayBounds(now);

  const [schedules, checks, members] = await Promise.all([
    supabase
      .from("meal_schedule")
      .select("id, time_of_day, quantity, product!inner(name, category, unit, cat_id)")
      .eq("active", true)
      .eq("product.cat_id", catId),
    supabase
      .from("event")
      .select("id, meal_schedule_id, author_id, occurred_at")
      .eq("cat_id", catId)
      .eq("type", "meal")
      .not("meal_schedule_id", "is", null)
      .gte("occurred_at", start.toISOString())
      .lt("occurred_at", end.toISOString())
      .order("occurred_at"),
    supabase.from("member").select("user_id, first_name").eq("cat_id", catId),
  ]);

  if (schedules.error) throw schedules.error;
  if (checks.error) throw checks.error;
  if (members.error) throw members.error;

  return buildTodayMeals(
    schedules.data.map((row) => ({
      id: row.id,
      timeOfDay: row.time_of_day,
      quantity: row.quantity,
      label: mealLabel(row.product.category, row.product.name),
      unit: toMealUnit(row.product.unit),
    })),
    checks.data.flatMap((row) =>
      row.meal_schedule_id
        ? [{ eventId: row.id, mealScheduleId: row.meal_schedule_id, authorId: row.author_id }]
        : [],
    ),
    new Map(members.data.map((row) => [row.user_id, row.first_name])),
    myUserId,
  );
}

/** Marks a meal as given, signed by the signed-in user. Returns a French error or null. */
export async function checkMeal(catId: string, mealScheduleId: string): Promise<string | null> {
  const { error } = await supabase
    .from("event")
    .insert({ cat_id: catId, type: "meal", meal_schedule_id: mealScheduleId });
  return error ? MEAL_MESSAGES.saveFailed : null;
}

/** Removes a check made by mistake. Returns a French error or null. */
export async function uncheckMeal(eventId: string): Promise<string | null> {
  const { error } = await supabase.from("event").delete().eq("id", eventId);
  return error ? MEAL_MESSAGES.saveFailed : null;
}

/**
 * Calls onChange whenever an event row changes (someone else checked a meal),
 * so every phone shows it at once. Returns the function that stops listening.
 */
export function subscribeToMeals(catId: string, onChange: () => void): () => void {
  const channel = supabase
    .channel(`meals-${catId}`)
    .on("postgres_changes", { event: "*", schema: "public", table: "event" }, onChange)
    .subscribe();
  return () => {
    void supabase.removeChannel(channel);
  };
}

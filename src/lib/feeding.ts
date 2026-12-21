// Alimentation: the meal plan grouped by food, with each food's daily total.
// Any member can add, change or delete a meal (RLS: members of the cat).
// When a food's daily amount changes, the stock left today is saved first as a
// new starting point, so past days keep the old dose (spec UC06).

import { forgetCache } from "./cache";
import { formatQuantity, mealLabel, type MealUnit } from "./meals";
import { recordRationCheckpoint } from "./stock";
import { supabase } from "./supabase";
import { t, translated } from "./i18n";

export type PlannedMeal = {
  id: string;
  /** "HH:MM:SS", as Postgres returns a time. */
  timeOfDay: string;
  quantity: number;
};

/** One food (product) and its meals of the day. */
export type FoodGroup = {
  productId: string;
  /** "Croquettes", "Pâtée", or the product name for other foods. */
  label: string;
  /** Full product name, e.g. "Croquettes Royal Canin Sterilised". */
  productName: string;
  unit: MealUnit;
  meals: PlannedMeal[];
  /** Sum of the meals' quantities: what the cat eats of this food per day. */
  dailyTotal: number;
};

export const FEEDING_MESSAGES = translated({
  loadFailed: "Impossible de charger les repas.",
  saveFailed: "Impossible d'enregistrer. Réessaie.",
  deleteFailed: "Impossible de supprimer ce repas. Réessaie.",
  noFood: "Aucun aliment enregistré pour l'instant.",
  noMeal: "Aucun repas prévu.",
  timeMissing: "Choisis une heure.",
  quantityInvalid: "Indique une quantité supérieure à zéro.",
  quantityTooHigh: "Cette quantité semble trop grande.",
  gramsWhole: "Indique un nombre de grammes entier, sans virgule.",
});

/** Pouch amounts offered as buttons for wet food. */
export const POUCH_CHOICES = [0.25, 0.5, 0.75, 1] as const;

/** Upper bounds, to catch typos (100 instead of 10). */
const MAX_QUANTITY: Readonly<Record<MealUnit, number>> = { g: 500, pouch: 4 };

/** Kibble first, then wet food, then other foods by name. */
const CATEGORY_ORDER = ["kibble", "wet_food"];

type ProductRow = {
  id: string;
  name: string;
  category: string;
  unit: string;
  meal_schedule: { id: string; time_of_day: string; quantity: number; active: boolean }[];
};

function categoryRank(category: string): number {
  const index = CATEGORY_ORDER.indexOf(category);
  return index === -1 ? CATEGORY_ORDER.length : index;
}

/** Groups active meals by food, meals sorted by time, with each food's daily total. */
export function buildFoodGroups(products: ProductRow[]): FoodGroup[] {
  return [...products]
    .sort((a, b) => categoryRank(a.category) - categoryRank(b.category) || a.name.localeCompare(b.name, "fr"))
    .map((product) => {
      const meals = product.meal_schedule
        .filter((meal) => meal.active)
        .map((meal) => ({ id: meal.id, timeOfDay: meal.time_of_day, quantity: meal.quantity }))
        .sort((a, b) => a.timeOfDay.localeCompare(b.timeOfDay));
      // Rounded to avoid float leftovers such as 0.30000000000000004.
      const dailyTotal = Math.round(meals.reduce((sum, meal) => sum + meal.quantity, 0) * 1000) / 1000;
      return {
        productId: product.id,
        label: mealLabel(product.category, product.name),
        productName: product.name,
        unit: product.unit === "pouch" ? "pouch" : "g",
        meals,
        dailyTotal,
      };
    });
}

/** "40 g / jour", "½ sachet / jour"; "Aucun repas" when nothing is planned. */
export function formatDailyTotal(total: number, unit: MealUnit): string {
  return total > 0 ? t("{quantity} / jour", { quantity: formatQuantity(total, unit) }) : t("Aucun repas");
}

/** A French error for the meal form, or null if it can be saved. */
export function validateMeal(time: string, quantity: number, unit: MealUnit): string | null {
  if (!/^\d{2}:\d{2}$/.test(time)) return FEEDING_MESSAGES.timeMissing;
  if (!Number.isFinite(quantity) || quantity <= 0) return FEEDING_MESSAGES.quantityInvalid;
  if (quantity > MAX_QUANTITY[unit]) return FEEDING_MESSAGES.quantityTooHigh;
  if (unit === "g" && !Number.isInteger(quantity)) return FEEDING_MESSAGES.gramsWhole;
  return null;
}

/** Reads "10", "7,5" or "7.5" typed in the grams field; NaN if it is not a number. */
export function parseGrams(text: string): number {
  const normalized = text.trim().replace(",", ".");
  return normalized === "" ? Number.NaN : Number(normalized);
}

/** Loads the cat's foods and their meals. Throws on network errors. */
export async function fetchFoodGroups(catId: string): Promise<FoodGroup[]> {
  const { data, error } = await supabase
    .from("product")
    .select("id, name, category, unit, meal_schedule(id, time_of_day, quantity, active)")
    .eq("cat_id", catId);
  if (error) throw error;
  return buildFoodGroups(data);
}

/** Accueil keeps today's meals in memory: forget them so it shows the new plan. */
function forgetTodayMeals() {
  forgetCache("meals:");
}

/**
 * Before the daily amount of a food changes: saves what is left today with the old
 * ration (spec UC06), so past days keep the old dose. False if it could not be saved.
 */
async function checkpointStock(productId: string): Promise<boolean> {
  try {
    await recordRationCheckpoint(productId, new Date());
    return true;
  } catch {
    return false;
  }
}

/** Adds a meal to a food. Returns a French error or null. */
export async function addMeal(productId: string, time: string, quantity: number): Promise<string | null> {
  if (!(await checkpointStock(productId))) return FEEDING_MESSAGES.saveFailed;
  const { error } = await supabase
    .from("meal_schedule")
    .insert({ product_id: productId, time_of_day: time, quantity });
  forgetTodayMeals();
  return error ? FEEDING_MESSAGES.saveFailed : null;
}

/** Changes a meal's time and quantity. Returns a French error or null. */
export async function updateMeal(
  meal: { id: string; productId: string; previousQuantity: number },
  time: string,
  quantity: number,
): Promise<string | null> {
  // Only a new quantity changes the daily amount; a new time does not.
  if (quantity !== meal.previousQuantity && !(await checkpointStock(meal.productId))) {
    return FEEDING_MESSAGES.saveFailed;
  }
  const { error } = await supabase
    .from("meal_schedule")
    .update({ time_of_day: time, quantity })
    .eq("id", meal.id);
  forgetTodayMeals();
  return error ? FEEDING_MESSAGES.saveFailed : null;
}

/**
 * Deletes a meal for good, with the times it was checked as given (that history
 * is not kept: it has no use once the meal is gone). Returns a French error or null.
 */
export async function deleteMeal(mealId: string, productId: string): Promise<string | null> {
  if (!(await checkpointStock(productId))) return FEEDING_MESSAGES.deleteFailed;
  const checks = await supabase.from("event").delete().eq("meal_schedule_id", mealId);
  if (checks.error) return FEEDING_MESSAGES.deleteFailed;
  const { error } = await supabase.from("meal_schedule").delete().eq("id", mealId);
  forgetTodayMeals();
  return error ? FEEDING_MESSAGES.deleteFailed : null;
}

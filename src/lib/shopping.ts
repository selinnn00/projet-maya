// Shared shopping list ("À acheter", top of the Stocks page).
//
// Two kinds of items:
//   - automatic: every food whose stock is in alert (7 days or less). They are
//     computed from the stock, never stored, so two phones can never add the same
//     one twice, and they leave the list by themselves once the stock is back up;
//   - free items typed by a member (litter, treats…), stored in shopping_item.
// A checked item stays crossed out with the buyer's first name until midnight.
// Checking an automatic item stores a purchased row, only to show who bought it.

import { dayBounds } from "./meals";
import type { FoodStock } from "./stock";
import { supabase } from "./supabase";
import { capitalize, lowerCase, t, translated } from "./i18n";

/** A shopping_item row, as the app uses it. */
export type ShoppingRow = {
  id: string;
  label: string;
  productId: string | null;
  purchased: boolean;
  purchasedBy: string | null;
  /** ISO time; null while not bought. */
  purchasedAt: string | null;
  createdAt: string;
};

export type ShoppingEntry =
  | { kind: "auto"; productId: string; label: string }
  | { kind: "item"; id: string; label: string }
  | { kind: "bought"; id: string; label: string; byName: string | null; byMe: boolean; free: boolean };

export const SHOPPING_MESSAGES = translated({
  loadFailed: "Impossible de charger la liste de courses.",
  saveFailed: "Impossible d'enregistrer. Réessaie.",
  labelMissing: "Écris ce qu'il faut acheter.",
  labelTooLong: "C'est un peu long : 80 caractères au plus.",
  empty: "Rien à acheter pour l'instant.",
});

const MAX_LABEL = 80;

/**
 * The list in display order: foods in alert first, then the free items still to buy
 * (oldest first), then what was bought today (crossed out).
 */
export function buildShoppingList(
  rows: ShoppingRow[],
  foods: FoodStock[],
  firstNames: ReadonlyMap<string, string | null>,
  myUserId: string,
  now: Date,
): ShoppingEntry[] {
  const { start } = dayBounds(now);
  const auto: ShoppingEntry[] = foods
    .filter((food) => food.status.known && food.status.level !== "ok")
    // Just the food's name: the size is chosen in "+ Achat", opened by checking it.
    .map((food) => ({ kind: "auto", productId: food.productId, label: food.label }));

  const toBuy: ShoppingEntry[] = rows
    .filter((row) => !row.purchased)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    .map((row) => ({ kind: "item", id: row.id, label: row.label }));

  const bought: ShoppingEntry[] = rows
    .filter((row) => row.purchased && row.purchasedAt !== null && new Date(row.purchasedAt) >= start)
    .sort((a, b) => (a.purchasedAt ?? "").localeCompare(b.purchasedAt ?? ""))
    .map((row) => ({
      kind: "bought",
      id: row.id,
      // A food bought from the list shows its name in the current language, not the one saved then.
      label: foods.find((food) => food.productId === row.productId)?.label ?? row.label,
      byName: row.purchasedBy ? (firstNames.get(row.purchasedBy) ?? null) : null,
      byMe: row.purchasedBy === myUserId,
      free: row.productId === null,
    }));

  return [...auto, ...toBuy, ...bought];
}

/** Number of things still to buy (the "N choses à acheter" badge). */
export function countToBuy(entries: ShoppingEntry[]): number {
  return entries.filter((entry) => entry.kind !== "bought").length;
}

/** The words after the badge's number: "chose à acheter", "choses à acheter". */
export function toBuyWords(count: number): string {
  return count === 1 ? t("chose à acheter") : t("choses à acheter");
}

/** "Acheté par Maman", "Acheté par toi", or "Acheté" if the buyer is unknown. */
export function formatBoughtBy(entry: { byName: string | null; byMe: boolean }): string {
  if (entry.byMe) return t("Acheté par toi");
  return entry.byName ? t("Acheté par {name}", { name: entry.byName }) : t("Acheté");
}

/** "Plus de croquettes", "Plus de pâtée": the red Accueil alert for a food at zero. */
export function outOfStockLabel(foodLabel: string): string {
  // Lower case inside the sentence ("Plus de croquettes"), capital at its start in every language.
  return capitalize(t("Plus de {food}", { food: lowerCase(foodLabel) }));
}

/** A French error for the "Ajouter un article" field, or null. */
export function validateShoppingLabel(text: string): string | null {
  const label = text.trim();
  if (label === "") return SHOPPING_MESSAGES.labelMissing;
  if (label.length > MAX_LABEL) return SHOPPING_MESSAGES.labelTooLong;
  return null;
}

// --- Database -------------------------------------------------------------

/** What the list needs from the database: the rows of today and the members' first names. */
export type ShoppingData = { rows: ShoppingRow[]; firstNames: Map<string, string | null> };

/** Loads the items still to buy and those bought today. Throws on network errors. */
export async function fetchShoppingData(catId: string, now: Date): Promise<ShoppingData> {
  const { start } = dayBounds(now);
  const [items, members] = await Promise.all([
    supabase
      .from("shopping_item")
      .select("id, label, product_id, purchased, purchased_by, purchased_at, created_at")
      .eq("cat_id", catId)
      .or(`purchased.eq.false,purchased_at.gte.${start.toISOString()}`),
    supabase.from("member").select("user_id, first_name").eq("cat_id", catId),
  ]);
  if (items.error) throw items.error;
  if (members.error) throw members.error;

  return {
    rows: items.data.map((row) => ({
      id: row.id,
      label: row.label,
      productId: row.product_id,
      purchased: row.purchased,
      purchasedBy: row.purchased_by,
      purchasedAt: row.purchased_at,
      createdAt: row.created_at,
    })),
    firstNames: new Map(members.data.map((row) => [row.user_id, row.first_name])),
  };
}

/** Adds a free item. Returns a French error or null. */
export async function addShoppingItem(catId: string, text: string): Promise<string | null> {
  const invalid = validateShoppingLabel(text);
  if (invalid) return invalid;
  const { error } = await supabase.from("shopping_item").insert({ cat_id: catId, label: text.trim() });
  return error ? SHOPPING_MESSAGES.saveFailed : null;
}

/** Marks a free item as bought by the signed-in member. Returns a French error or null. */
export async function checkShoppingItem(id: string, myUserId: string, now: Date): Promise<string | null> {
  const { error } = await supabase
    .from("shopping_item")
    .update({ purchased: true, purchased_by: myUserId, purchased_at: now.toISOString() })
    .eq("id", id);
  return error ? SHOPPING_MESSAGES.saveFailed : null;
}

/** Puts a free item checked by mistake back on the list. Returns a French error or null. */
export async function uncheckShoppingItem(id: string): Promise<string | null> {
  const { error } = await supabase
    .from("shopping_item")
    .update({ purchased: false, purchased_by: null, purchased_at: null })
    .eq("id", id);
  return error ? SHOPPING_MESSAGES.saveFailed : null;
}

/** Deletes an item added by mistake. Returns a French error or null. */
export async function removeShoppingItem(id: string): Promise<string | null> {
  const { error } = await supabase.from("shopping_item").delete().eq("id", id);
  return error ? SHOPPING_MESSAGES.saveFailed : null;
}

/**
 * After the purchase of a food in alert: keeps a crossed-out line "Croquettes,
 * acheté par …" until midnight. Only a trace: the stock itself comes from the purchase.
 */
export async function recordAutoBought(
  catId: string,
  productId: string,
  label: string,
  myUserId: string,
  now: Date,
): Promise<void> {
  // A missing trace is not worth an error: the purchase itself is saved.
  await supabase.from("shopping_item").insert({
    cat_id: catId,
    label,
    product_id: productId,
    auto_added: true,
    purchased: true,
    purchased_by: myUserId,
    purchased_at: now.toISOString(),
  });
}

/**
 * Calls onChange whenever the list or the stock changes on another phone.
 * Returns the function that stops listening.
 */
export function subscribeToShopping(catId: string, onChange: () => void): () => void {
  const channel = supabase
    .channel(`shopping-${catId}`)
    .on("postgres_changes", { event: "*", schema: "public", table: "shopping_item" }, onChange)
    .on("postgres_changes", { event: "*", schema: "public", table: "stock_movement" }, onChange)
    .subscribe();
  return () => {
    void supabase.removeChannel(channel);
  };
}

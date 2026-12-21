// Stocks: what is left of each food, always computed, never stored (spec, section 6).
//
// Every purchase goes in reserve. Each morning the day's portion is prepared in a box,
// so the computation takes the whole day off in the morning. It walks day by day from
// the starting point to today. The starting point is the latest correction (what is left
// once that day's portion is out), otherwise the first purchase day, with nothing open.
// Each day after it:
//   - packages recorded as opened that day are added (older data);
//   - if what is open is not enough for the day's portion, the oldest package in
//     reserve is opened (automatic opening: nobody lets the cat go hungry);
//   - the day's portion is taken off (never below zero).
// So the quantity shown is what is left once today's portion is out.
// Daily consumption is the sum of the food's active meals.

import { addDays, toLocalDateString } from "./dateTime";
import { mealLabel, type MealUnit } from "./meals";
import { supabase } from "./supabase";
import { formatDate, formatNumber, t, translated } from "./i18n";

export type StockMovement = {
  id: string;
  type: "purchase" | "correction";
  /** Package size for a purchase, quantity really left for a correction. */
  quantity: number;
  /** "YYYY-MM-DD": purchase or correction day. */
  occurredOn: string;
  /** "YYYY-MM-DD" when the package was opened; null = in reserve. */
  openedOn: string | null;
  /** When it was recorded (ISO), to order two movements of the same day. */
  createdAt: string;
};

/** Result of the day-by-day computation. */
export type StockComputation = {
  /** Open quantity left once today's portion is out. */
  remaining: number;
  /** True when what was open could not cover today's portion. */
  shortToday: boolean;
  /** Reserve packages assumed opened, with the day they were needed. */
  autoOpened: { id: string; on: string }[];
  /** Packages still in reserve, oldest first. */
  reserve: StockMovement[];
  /** Size of the package being eaten now; null if none was ever opened. */
  currentPackageSize: number | null;
};

/** ok > 7 days left; soon ≤ 7; urgent ≤ 3; empty = nothing left at all. */
export type StockLevel = "ok" | "soon" | "urgent" | "empty";

export type StockStatus =
  | { known: false }
  | {
      known: true;
      /** Open quantity left once today's portion is out. */
      remaining: number;
      /** Whole days of meals left after today, counting the reserve; null if not eaten. */
      daysLeft: number | null;
      /** "YYYY-MM-DD" of the last day with food; null when daysLeft is null or 0. */
      endDate: string | null;
      /** Whole days after today the open package alone lasts; null if not eaten. */
      openDaysLeft: number | null;
      /** "YYYY-MM-DD" of the last day the open package covers; null when openDaysLeft is null or 0. */
      openEndDate: string | null;
      level: StockLevel;
      /** True when what was open could not cover today's portion. */
      shortToday: boolean;
    };

/** One package waiting in reserve. */
export type ReservePackage = { id: string; size: number };

export type FoodStock = {
  productId: string;
  label: string;
  productName: string;
  unit: MealUnit;
  /** Size of the last package bought (default for the next "+ Achat"). */
  packageSize: number;
  /** Size of the package being eaten now, for the level bar. */
  currentPackageSize: number;
  dailyConsumption: number;
  status: StockStatus;
  /** Number of packages still in reserve. */
  reserveCount: number;
  /** Packages in reserve, oldest first. */
  reservePackages: ReservePackage[];
};

export const STOCK_MESSAGES = translated({
  loadFailed: "Impossible de charger les stocks.",
  saveFailed: "Impossible d'enregistrer. Réessaie.",
  noFood: "Aucun aliment enregistré pour l'instant.",
  unknown: "Stock pas encore renseigné",
  quantityInvalid: "Indique une quantité (0 si c'est vide).",
  gramsWhole: "Indique un nombre de grammes entier, sans virgule.",
  pouchQuarter: "Indique des quarts de sachet : 0,25 ; 0,5 ; 0,75…",
  pouchWhole: "Indique un nombre entier de sachets.",
  countInvalid: "Indique un nombre de paquets entre 1 et 20.",
  sizeInvalid: "Indique une taille de paquet valable.",
});

/** Common package sizes offered as buttons: grams for kibble, pouches for wet food. */
export const PACKAGE_SIZE_CHOICES: Readonly<Record<MealUnit, readonly number[]>> = {
  g: [400, 2000, 4000, 10000],
  pouch: [12],
};

/** Largest package accepted, to catch typos. */
const MAX_PACKAGE_SIZE: Readonly<Record<MealUnit, number>> = { g: 20000, pouch: 48 };

/** Alert thresholds, in days left. */
export const SOON_DAYS = 7;
export const URGENT_DAYS = 3;

/** Rounds away float leftovers (0.30000000000000004). */
function round(value: number): number {
  return Math.round(value * 1000) / 1000;
}

/** Orders movements of the same day by when they were recorded. */
function compareRecorded(a: StockMovement, b: StockMovement): number {
  return a.createdAt.localeCompare(b.createdAt);
}

type OpenedMovement = StockMovement & { openedOn: string };

/** Walks from the starting point to today; null if no starting point exists yet. */
export function simulateStock(
  movements: StockMovement[],
  dailyConsumption: number,
  today: string,
): StockComputation | null {
  const start = movements
    .filter((m) => m.type === "correction" && m.occurredOn <= today)
    .sort((a, b) => a.occurredOn.localeCompare(b.occurredOn) || compareRecorded(a, b))
    .at(-1);

  const opened = movements
    .filter((m): m is OpenedMovement => m.type === "purchase" && m.openedOn !== null && m.openedOn <= today)
    .sort((a, b) => a.openedOn.localeCompare(b.openedOn) || compareRecorded(a, b));

  // Never opened (or only planned for a later day): in reserve, oldest first.
  const reserve = movements
    .filter((m) => m.type === "purchase" && (m.openedOn === null || m.openedOn > today))
    .sort((a, b) => a.occurredOn.localeCompare(b.occurredOn) || compareRecorded(a, b));

  let remaining: number;
  let day: string;
  let pending: OpenedMovement[];
  if (start) {
    remaining = start.quantity;
    day = start.occurredOn;
    // A package opened the same day counts only if recorded after the correction
    // (otherwise the correction already included it).
    pending = opened.filter(
      (m) => m.openedOn > start.occurredOn || (m.openedOn === start.occurredOn && m.createdAt > start.createdAt),
    );
  } else {
    const first = [opened[0]?.openedOn, reserve[0]?.occurredOn].filter((d): d is string => d !== undefined).sort()[0];
    if (first === undefined) return null;
    remaining = 0;
    day = first;
    pending = opened;
  }

  const before = opened.filter((m) => !pending.includes(m));
  let currentPackageSize: number | null = before.at(-1)?.quantity ?? null;
  const autoOpened: { id: string; on: string }[] = [];
  let shortToday = false;

  const addOpenedOn = (date: string) => {
    for (const pack of pending.filter((m) => m.openedOn === date)) {
      remaining += pack.quantity;
      currentPackageSize = pack.quantity;
    }
  };

  /** One morning: open what the portion needs, then take the portion out. */
  const prepareDay = (date: string) => {
    addOpenedOn(date);
    while (dailyConsumption > 0 && remaining < dailyConsumption) {
      const index = reserve.findIndex((m) => m.occurredOn <= date);
      if (index === -1) break;
      const [pack] = reserve.splice(index, 1);
      remaining += pack.quantity;
      currentPackageSize = pack.quantity;
      autoOpened.push({ id: pack.id, on: date });
    }
    shortToday = remaining < dailyConsumption;
    remaining = Math.max(0, remaining - dailyConsumption);
  };

  // The correction day's portion is already out; without a correction, the first day is a full one.
  if (start) addOpenedOn(day);
  else prepareDay(day);
  while (day < today) {
    day = addDays(day, 1);
    prepareDay(day);
  }

  return { remaining: round(remaining), shortToday, autoOpened, reserve, currentPackageSize };
}

/** Open quantity left once today's portion is out, or null if no starting point exists yet. */
export function computeRemaining(movements: StockMovement[], dailyConsumption: number, today: string): number | null {
  return simulateStock(movements, dailyConsumption, today)?.remaining ?? null;
}

/** Alert level from everything left (open and reserve) and the days it lasts. */
export function stockLevel(total: number, daysLeft: number | null): StockLevel {
  if (total <= 0) return "empty";
  if (daysLeft === null) return "ok";
  if (daysLeft <= URGENT_DAYS) return "urgent";
  if (daysLeft <= SOON_DAYS) return "soon";
  return "ok";
}

/** Status shown on a food card, from a computation. */
export function stockStatusFrom(computation: StockComputation | null, dailyConsumption: number, today: string): StockStatus {
  if (!computation) return { known: false };
  const reserveTotal = computation.reserve.reduce((sum, m) => sum + m.quantity, 0);
  const total = round(computation.remaining + reserveTotal);
  const daysLeft = dailyConsumption > 0 ? Math.floor(round(total / dailyConsumption)) : null;
  const openDaysLeft = dailyConsumption > 0 ? Math.floor(round(computation.remaining / dailyConsumption)) : null;
  return {
    known: true,
    remaining: computation.remaining,
    daysLeft,
    // 200 g left after today's portion, at 40 g a day: 5 more days, so until today + 5.
    endDate: daysLeft === null || daysLeft === 0 ? null : addDays(today, daysLeft),
    openDaysLeft,
    openEndDate: openDaysLeft === null || openDaysLeft === 0 ? null : addDays(today, openDaysLeft),
    level: stockLevel(total, daysLeft),
    shortToday: computation.shortToday,
  };
}

/** Remaining quantity, days left, end date and alert level for one food. */
export function computeStockStatus(movements: StockMovement[], dailyConsumption: number, today: string): StockStatus {
  return stockStatusFrom(simulateStock(movements, dailyConsumption, today), dailyConsumption, today);
}

const QUARTERS = ["", "¼", "½", "¾"];

/** "850 g", "1,2 kg", "¾ sachet", "6 ½ sachets" (pouches rounded down to a quarter). */
export function formatStockQuantity(quantity: number, unit: MealUnit): string {
  if (unit === "g") {
    if (quantity >= 1000) return `${formatNumber(Math.floor(quantity / 100) / 10, { maximumFractionDigits: 1 })}\u00a0kg`;
    return `${Math.round(quantity)}\u00a0g`;
  }
  const quarters = Math.floor(round(quantity * 4));
  const whole = Math.floor(quarters / 4);
  const fraction = QUARTERS[quarters % 4];
  if (whole === 0) return t("{amount} sachet", { amount: fraction || "0" });
  const amount = fraction ? `${whole}\u00a0${fraction}` : String(whole);
  return whole >= 2 || (whole === 1 && fraction) ? t("{amount} sachets", { amount }) : t("{amount} sachet", { amount });
}

/** "1 jour", "30 jours". */
export function formatDaysLeft(days: number): string {
  return days === 1 ? t("1 jour") : t("{days} jours", { days });
}

/** "jusqu'au 23 décembre". */
export function formatEndDate(isoDate: string): string {
  const [year, month, day] = isoDate.split("-").map(Number);
  return t("jusqu'au {date}", { date: formatDate(new Date(year, month - 1, day), { day: "numeric", month: "long" }) });
}

/** Text shown with the alert colors; null when everything is fine. */
export function levelLabel(level: StockLevel): string | null {
  if (level === "soon") return t("Bientôt à racheter");
  if (level === "urgent") return t("À racheter vite");
  if (level === "empty") return t("Épuisé");
  return null;
}

/** Fill of the level bar: share of the current package left, from 0 to 1. */
export function stockProgress(remaining: number, packageSize: number): number {
  if (packageSize <= 0) return 0;
  return Math.min(1, Math.max(0, remaining / packageSize));
}

/** "1 paquet en réserve", "2 paquets en réserve". */
export function formatReserve(count: number): string {
  return count === 1 ? t("1 paquet en réserve") : t("{count} paquets en réserve", { count });
}

// --- Database -------------------------------------------------------------

type MovementRow = {
  id: string;
  type: string;
  quantity: number;
  occurred_on: string;
  opened_on: string | null;
  created_at: string;
};

function toMovement(row: MovementRow): StockMovement {
  return {
    id: row.id,
    type: row.type === "correction" ? "correction" : "purchase",
    quantity: row.quantity,
    occurredOn: row.occurred_on,
    openedOn: row.opened_on,
    createdAt: row.created_at,
  };
}

/** Sum of the active meals of a food: what the cat eats of it per day. */
function dailyFrom(meals: { quantity: number; active: boolean }[]): number {
  return round(meals.filter((m) => m.active).reduce((sum, m) => sum + m.quantity, 0));
}

const CATEGORY_ORDER = ["kibble", "wet_food"];

const MOVEMENT_COLUMNS = "id, type, quantity, occurred_on, opened_on, created_at";

/** Loads every food of the cat with its computed stock. Throws on network errors. */
export async function fetchFoodStocks(catId: string, now: Date): Promise<FoodStock[]> {
  const { data, error } = await supabase
    .from("product")
    .select(`id, name, category, unit, package_size, meal_schedule(quantity, active), stock_movement(${MOVEMENT_COLUMNS})`)
    .eq("cat_id", catId);
  if (error) throw error;

  const today = toLocalDateString(now);
  const rank = (category: string) => {
    const index = CATEGORY_ORDER.indexOf(category);
    return index === -1 ? CATEGORY_ORDER.length : index;
  };

  return [...data]
    .sort((a, b) => rank(a.category) - rank(b.category) || a.name.localeCompare(b.name, "fr"))
    .map((product) => {
      const dailyConsumption = dailyFrom(product.meal_schedule);
      const computation = simulateStock(product.stock_movement.map(toMovement), dailyConsumption, today);
      return {
        productId: product.id,
        label: mealLabel(product.category, product.name),
        productName: product.name,
        unit: product.unit === "pouch" ? "pouch" : "g",
        packageSize: product.package_size,
        currentPackageSize: computation?.currentPackageSize ?? product.package_size,
        dailyConsumption,
        status: stockStatusFrom(computation, dailyConsumption, today),
        reserveCount: computation?.reserve.length ?? 0,
        reservePackages:
          computation?.reserve.map((m) => ({ id: m.id, size: m.quantity })) ?? [],
      };
    });
}

/**
 * Records `count` packages of `packageSize` bought today, all in reserve: each one is
 * opened automatically when the open one runs short. The size becomes the food's
 * default for the next purchase. Returns a French error or null.
 */
export async function recordPurchase(
  productId: string,
  packageSize: number,
  count: number,
  now: Date,
): Promise<string | null> {
  const today = toLocalDateString(now);
  const rows = Array.from({ length: count }, () => ({
    product_id: productId,
    type: "purchase",
    quantity: packageSize,
    occurred_on: today,
    opened_on: null,
  }));
  const { error } = await supabase.from("stock_movement").insert(rows);
  if (error) return STOCK_MESSAGES.saveFailed;
  // Remembering the size is a convenience: the purchase is saved even if this fails.
  await supabase.from("product").update({ package_size: packageSize }).eq("id", productId);
  return null;
}

/** Loads one food's movements and meals, and runs the computation for today. */
async function computeForProduct(productId: string, today: string): Promise<StockComputation | null> {
  const { data, error } = await supabase
    .from("product")
    .select(`meal_schedule(quantity, active), stock_movement(${MOVEMENT_COLUMNS})`)
    .eq("id", productId)
    .single();
  if (error) throw error;
  return simulateStock(data.stock_movement.map(toMovement), dailyFrom(data.meal_schedule), today);
}

/**
 * Saves the automatic openings as real ones. Done before a new starting point, so a
 * package the correction already counts is not opened a second time afterwards.
 */
async function saveAutoOpenings(computation: StockComputation | null): Promise<void> {
  for (const { id, on } of computation?.autoOpened ?? []) {
    const { error } = await supabase.from("stock_movement").update({ opened_on: on }).eq("id", id);
    if (error) throw error;
  }
}

async function insertCorrection(productId: string, quantity: number, today: string): Promise<void> {
  const { error } = await supabase
    .from("stock_movement")
    .insert({ product_id: productId, type: "correction", quantity, occurred_on: today });
  if (error) throw error;
}

/** Records the quantity really left today: the computation restarts from it. */
export async function correctStock(productId: string, quantity: number, now: Date): Promise<string | null> {
  const today = toLocalDateString(now);
  try {
    await saveAutoOpenings(await computeForProduct(productId, today));
    await insertCorrection(productId, quantity, today);
    return null;
  } catch {
    return STOCK_MESSAGES.saveFailed;
  }
}

/**
 * Before a ration changes: records what is left today with the current meals as a
 * new starting point, so past days keep the old dose (spec UC06). Does nothing if
 * the food's stock is not known yet. Throws on network errors.
 */
export async function recordRationCheckpoint(productId: string, now: Date): Promise<void> {
  const today = toLocalDateString(now);
  const computation = await computeForProduct(productId, today);
  if (!computation) return;
  await saveAutoOpenings(computation);
  await insertCorrection(productId, computation.remaining, today);
}

/** A French error for the "Corriger" form, or null: whole grams, or quarters of a pouch. */
export function validateCorrection(quantity: number, unit: MealUnit): string | null {
  if (!Number.isFinite(quantity) || quantity < 0) return STOCK_MESSAGES.quantityInvalid;
  if (unit === "g" && !Number.isInteger(quantity)) return STOCK_MESSAGES.gramsWhole;
  if (unit === "pouch" && !Number.isInteger(quantity * 4)) return STOCK_MESSAGES.pouchQuarter;
  return null;
}

/** Removes one package from the reserve (given away, or recorded by mistake). Returns a French error or null. */
export async function removeReservePackage(movementId: string): Promise<string | null> {
  const { error } = await supabase.from("stock_movement").delete().eq("id", movementId);
  return error ? STOCK_MESSAGES.saveFailed : null;
}

/** A French error for the "+ Achat" form, or null. */
export function validatePurchase(count: number, size: number, unit: MealUnit): string | null {
  if (!Number.isFinite(size) || size <= 0 || size > MAX_PACKAGE_SIZE[unit]) return STOCK_MESSAGES.sizeInvalid;
  if (unit === "pouch" && !Number.isInteger(size)) return STOCK_MESSAGES.pouchWhole;
  if (!Number.isInteger(count) || count < 1 || count > 20) return STOCK_MESSAGES.countInvalid;
  return null;
}

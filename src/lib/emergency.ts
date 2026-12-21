// Urgence page: vet contact, directions and Maya's key facts, read from the database.
// The vet's phone number lives only in the database (protected by RLS), never in the code.

import { CACHE_KEYS, readCache, writeCache } from "./cache";
import { formatCatAge } from "./cat";
import { toLocalDateString } from "./dateTime";
import { supabase } from "./supabase";
import { formatDate, formatNumber, t, translated } from "./i18n";

export type ActiveTreatment = {
  medication: string;
  dose: string;
  schedule: string;
  /** "YYYY-MM-DD", last day of the treatment. */
  endDate: string;
};

export type EmergencyInfo = {
  catName: string;
  birthDate: string | null;
  breed: string | null;
  neutered: boolean | null;
  microchipped: boolean | null;
  allergies: string | null;
  vetName: string | null;
  vetPhone: string | null;
  vetAddress: string | null;
  /** Latest weighing, or null if Maya was never weighed in the app. */
  lastWeight: { kg: number; on: Date } | null;
  /** Latest vaccine, with the next booster date ("YYYY-MM-DD") if known. */
  lastVaccine: { on: Date; nextDate: string | null } | null;
  treatments: ActiveTreatment[];
};

export const EMERGENCY_MESSAGES = translated({
  loadFailed: "Impossible de charger la page Urgence.",
  noAccess: "Tu n'as pas encore accès à Maya.",
  noVet: "Aucun vétérinaire enregistré.",
});

/**
 * Everything the Urgence page shows, or null if the user is not a member of any cat.
 * Throws on network errors.
 */
export async function fetchEmergencyInfo(now: Date): Promise<EmergencyInfo | null> {
  const { data: cat, error } = await supabase
    .from("cat")
    .select("id, name, birth_date, breed, neutered, microchipped, allergies, vet_name, vet_phone, vet_address")
    .order("created_at")
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  if (!cat) return null;

  const today = toLocalDateString(now);
  const [weighing, vaccine, treatments] = await Promise.all([
    supabase
      .from("event")
      .select("value, occurred_at")
      .eq("cat_id", cat.id)
      .eq("type", "weighing")
      .not("value", "is", null)
      .order("occurred_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from("event")
      .select("occurred_at, next_date")
      .eq("cat_id", cat.id)
      .eq("type", "vaccine")
      .order("occurred_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from("treatment")
      .select("medication, dose, schedule, end_date")
      .eq("cat_id", cat.id)
      .lte("start_date", today)
      .gte("end_date", today)
      .order("end_date"),
  ]);
  if (weighing.error) throw weighing.error;
  if (vaccine.error) throw vaccine.error;
  if (treatments.error) throw treatments.error;

  return {
    catName: cat.name,
    birthDate: cat.birth_date,
    breed: cat.breed,
    neutered: cat.neutered,
    microchipped: cat.microchipped,
    allergies: cat.allergies,
    vetName: cat.vet_name,
    vetPhone: cat.vet_phone,
    vetAddress: cat.vet_address,
    lastWeight:
      weighing.data && weighing.data.value !== null
        ? { kg: weighing.data.value, on: new Date(weighing.data.occurred_at) }
        : null,
    lastVaccine: vaccine.data
      ? { on: new Date(vaccine.data.occurred_at), nextDate: vaccine.data.next_date }
      : null,
    treatments: treatments.data.map((t) => ({
      medication: t.medication,
      dose: t.dose,
      schedule: t.schedule,
      endDate: t.end_date,
    })),
  };
}

/** Loads the Urgence page data and keeps it in memory for the next visit. */
export async function loadEmergencyInfo(): Promise<EmergencyInfo | null> {
  const info = await fetchEmergencyInfo(new Date());
  writeCache(CACHE_KEYS.emergency, info);
  return info;
}

/** The last loaded Urgence data; undefined if it was never loaded in this session. */
export function readCachedEmergencyInfo(): EmergencyInfo | null | undefined {
  return readCache<EmergencyInfo | null>(CACHE_KEYS.emergency);
}

/**
 * Loads the Urgence page ahead of time (called from Accueil), so it opens at once.
 * Errors are ignored: the page loads again on its own when opened.
 */
export function prefetchEmergencyInfo(): void {
  loadEmergencyInfo().catch(() => {});
}

/** "tel:+32497645747" from "+32 497 64 57 47"; null if there is no number to dial. */
export function telHref(phone: string | null): string | null {
  if (!phone) return null;
  const dialable = phone.replace(/[^\d+]/g, "");
  return /\d/.test(dialable) ? `tel:${dialable}` : null;
}

/** One line per comma-separated part: ["Cabinet SibVet", "Chaussée de Bastogne 32C", "6640 Sibret"]. */
export function addressLines(address: string): string[] {
  return address
    .split(",")
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
}

/**
 * The part of the address the map apps can find: from the street on. A name before it
 * ("Cabinet SibVet, ...") makes them search for a place by that name instead, often elsewhere.
 * The street is the first part with a number; without one, the whole address is kept.
 */
export function mapAddress(address: string): string {
  const parts = addressLines(address);
  const street = parts.findIndex((part) => /\d/.test(part));
  return (street > 0 ? parts.slice(street) : parts).join(", ");
}

/** Directions to an address in Google Maps, Waze and Apple Plans (its name left out). */
export function directionsLinks(address: string): { google: string; waze: string; apple: string } {
  const query = encodeURIComponent(mapAddress(address));
  return {
    google: `https://www.google.com/maps/dir/?api=1&destination=${query}`,
    waze: `https://waze.com/ul?q=${query}&navigate=yes`,
    apple: `https://maps.apple.com/?daddr=${query}`,
  };
}

const LONG_DATE = { day: "numeric", month: "long", year: "numeric" } as const;

/** "3,6 kg". */
export function formatWeight(kg: number): string {
  return `${formatNumber(kg, { maximumFractionDigits: 2 })}\u00a0kg`;
}

/** "12 août 2025", from a Date or a "YYYY-MM-DD" calendar date. */
export function formatLongDate(value: Date | string): string {
  if (typeof value === "string") {
    const [year, month, day] = value.split("-").map(Number);
    return formatDate(new Date(year, month - 1, day), LONG_DATE);
  }
  return formatDate(value, LONG_DATE);
}

/** Age on one line, birth date below: { age: "1 an", born: "née le 12 août 2025" }. */
export function formatAgeLines(birthDate: string | null, now: Date): { age: string | null; born: string } | null {
  if (!birthDate) return null;
  return { age: formatCatAge(birthDate, now), born: t("née le {date}", { date: formatLongDate(birthDate) }) };
}

/** "Stérilisée · Pucée" (only what is filled in); null if neither is known. */
export function formatIdentity(neutered: boolean | null, microchipped: boolean | null): string | null {
  const parts: string[] = [];
  if (neutered !== null) parts.push(neutered ? t("Stérilisée") : t("Non stérilisée"));
  if (microchipped !== null) parts.push(microchipped ? t("Pucée") : t("Non pucée"));
  return parts.length > 0 ? parts.join(" · ") : null;
}

/** The allergies as written, or "Aucune allergie connue". */
export function formatAllergies(allergies: string | null): string {
  const text = allergies?.trim();
  return text ? text : t("Aucune allergie connue");
}

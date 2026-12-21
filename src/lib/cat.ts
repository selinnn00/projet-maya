import type { Tables } from "./database.types";
import { supabase } from "./supabase";
import { t, translated } from "./i18n";

/** What the screens need from the cat row. */
export type Cat = Pick<Tables<"cat">, "id" | "name" | "birth_date" | "owner_id">;

export const CAT_MESSAGES = translated({
  loadFailed: "Impossible de charger la fiche de Maya.",
  noAccess: "Tu n'as pas encore accès à Maya.",
});

/**
 * The cat the signed-in user is a member of (RLS only returns those),
 * or null if they are not a member of any cat yet. Throws on network errors.
 */
export async function fetchMyCat(): Promise<Cat | null> {
  const { data, error } = await supabase
    .from("cat")
    .select("id, name, birth_date, owner_id")
    .order("created_at")
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return data;
}

/** Parses a "YYYY-MM-DD" date as a local calendar date (not UTC). */
function parseLocalDate(value: string): Date {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
}

/** Age in whole months between a birth date and now. */
export function ageInMonths(birthDate: string, now: Date): number {
  const birth = parseLocalDate(birthDate);
  let months = (now.getFullYear() - birth.getFullYear()) * 12 + (now.getMonth() - birth.getMonth());
  if (now.getDate() < birth.getDate()) months -= 1;
  return months;
}

/** "2 ans", "1 an", "8 mois", "moins d'un mois"; null if unknown or in the future. */
export function formatCatAge(birthDate: string | null, now: Date): string | null {
  if (!birthDate) return null;
  const months = ageInMonths(birthDate, now);
  if (months < 0) return null;
  if (months < 1) return t("moins d'un mois");
  if (months < 12) return t("{months} mois", { months });
  const years = Math.floor(months / 12);
  return years === 1 ? t("1 an") : t("{years} ans", { years });
}

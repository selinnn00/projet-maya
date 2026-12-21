// First name shown in greetings. It lives in the user's own auth metadata
// (user_metadata.first_name) and is copied to member.first_name, which other
// members read (e.g. "✓ Maman" on a checked meal).

import { translated } from "./i18n";

export const FIRST_NAME_MAX_LENGTH = 30;

export const FIRST_NAME_MESSAGES = translated({
  empty: "Écris ton prénom.",
  saveFailed: "Impossible d'enregistrer ton prénom. Réessaie.",
});

/** Trims, collapses spaces and caps the length; null if nothing is left. */
export function normalizeFirstName(input: string): string | null {
  const cleaned = input.trim().replace(/\s+/g, " ");
  if (cleaned === "") return null;
  // Array.from keeps emojis and accents whole when cutting.
  return Array.from(cleaned).slice(0, FIRST_NAME_MAX_LENGTH).join("").trim();
}

/** Reads the first name from Supabase user metadata, or null if missing. */
export function readFirstName(metadata: Record<string, unknown> | undefined): string | null {
  const value = metadata?.first_name;
  return typeof value === "string" ? normalizeFirstName(value) : null;
}

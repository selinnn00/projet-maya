import { punctuate, t, type TextKey } from "./i18n";
import { isInSlot } from "./illustration";

export type Greeting = "Déjà debout" | "Bonjour" | "Bon après-midi" | "Bonsoir" | "Encore debout";

type GreetingSlot = {
  start: string;
  end: string;
  greeting: Greeting;
  /** The greeting with the first name: "Bonsoir {name}", "Encore debout, {name}". */
  withName: TextKey;
  /** Final mark: a greeting ends with "!", a question with "?". */
  mark: "!" | "?";
};

/**
 * Greeting by local time, [start, end). "Bonsoir" lasts until midnight ("00:00"
 * as an end means midnight). No "Bonne nuit": it sounds like a goodbye.
 */
export const GREETING_SLOTS: readonly GreetingSlot[] = [
  { start: "00:00", end: "05:00", greeting: "Encore debout", withName: "Encore debout, {name}", mark: "?" },
  { start: "05:00", end: "08:00", greeting: "Déjà debout", withName: "Déjà debout, {name}", mark: "!" },
  { start: "08:00", end: "12:00", greeting: "Bonjour", withName: "Bonjour {name}", mark: "!" },
  { start: "12:00", end: "18:00", greeting: "Bon après-midi", withName: "Bon après-midi {name}", mark: "!" },
  { start: "18:00", end: "00:00", greeting: "Bonsoir", withName: "Bonsoir {name}", mark: "!" },
];

function getSlot(date: Date): GreetingSlot {
  const minuteOfDay = date.getHours() * 60 + date.getMinutes();
  const slot = GREETING_SLOTS.find((s) => isInSlot(minuteOfDay, s));
  // The slots cover the whole day (checked by tests), so this never happens.
  if (!slot) throw new Error(`No greeting slot for minute ${minuteOfDay}`);
  return slot;
}

/** Greeting for the given local time, in French (the key of its translation). */
export function getGreeting(date: Date): Greeting {
  return getSlot(date).greeting;
}

/**
 * "Bonsoir Selin !", "Déjà debout, Selin !", "Encore debout, Selin ?", or the
 * greeting alone without a first name, in the current language.
 */
export function formatGreeting(date: Date, firstName: string | null): string {
  const { greeting, withName, mark } = getSlot(date);
  return punctuate(firstName ? t(withName, { name: firstName }) : t(greeting), mark);
}

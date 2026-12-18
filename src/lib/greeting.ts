import { isInSlot } from "./illustration";

export type Greeting = "Déjà debout" | "Bonjour" | "Bon après-midi" | "Bonsoir" | "Encore debout";

type GreetingSlot = {
  start: string;
  end: string;
  greeting: Greeting;
  /** Between the greeting and the first name: "Bonsoir Selin", "Encore debout, Selin". */
  separator: " " | ", ";
  /** Final mark: a greeting ends with "!", a question with "?". */
  mark: "!" | "?";
};

/**
 * Greeting by local time, [start, end). "Bonsoir" lasts until midnight ("00:00"
 * as an end means midnight). No "Bonne nuit": it sounds like a goodbye.
 */
export const GREETING_SLOTS: readonly GreetingSlot[] = [
  { start: "00:00", end: "05:00", greeting: "Encore debout", separator: ", ", mark: "?" },
  { start: "05:00", end: "08:00", greeting: "Déjà debout", separator: ", ", mark: "!" },
  { start: "08:00", end: "12:00", greeting: "Bonjour", separator: " ", mark: "!" },
  { start: "12:00", end: "18:00", greeting: "Bon après-midi", separator: " ", mark: "!" },
  { start: "18:00", end: "00:00", greeting: "Bonsoir", separator: " ", mark: "!" },
];

function getSlot(date: Date): GreetingSlot {
  const minuteOfDay = date.getHours() * 60 + date.getMinutes();
  const slot = GREETING_SLOTS.find((s) => isInSlot(minuteOfDay, s));
  // The slots cover the whole day (checked by tests), so this never happens.
  if (!slot) throw new Error(`No greeting slot for minute ${minuteOfDay}`);
  return slot;
}

/** Greeting for the given local time. */
export function getGreeting(date: Date): Greeting {
  return getSlot(date).greeting;
}

/**
 * "Bonsoir Selin !", "Déjà debout, Selin !", "Encore debout, Selin ?", or the
 * greeting alone without a first name. A non-breaking space goes before the
 * final mark (French style), so it never wraps alone onto a new line.
 */
export function formatGreeting(date: Date, firstName: string | null): string {
  const { greeting, separator, mark } = getSlot(date);
  const text = firstName ? `${greeting}${separator}${firstName}` : greeting;
  return `${text}\u00a0${mark}`;
}

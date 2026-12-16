import { isInSlot } from "./illustration";

export type Greeting = "Bonjour" | "Bon après-midi" | "Bonsoir" | "Bonne nuit";

/** Greeting by local time; [start, end), the last slot crosses midnight. */
export const GREETING_SLOTS: readonly { start: string; end: string; greeting: Greeting }[] = [
  { start: "05:00", end: "12:00", greeting: "Bonjour" },
  { start: "12:00", end: "18:00", greeting: "Bon après-midi" },
  { start: "18:00", end: "22:00", greeting: "Bonsoir" },
  { start: "22:00", end: "05:00", greeting: "Bonne nuit" },
];

/** Greeting for the given local time. */
export function getGreeting(date: Date): Greeting {
  const minuteOfDay = date.getHours() * 60 + date.getMinutes();
  const slot = GREETING_SLOTS.find((s) => isInSlot(minuteOfDay, s));
  // The slots cover the whole day (checked by tests), so this never happens.
  if (!slot) throw new Error(`No greeting slot for minute ${minuteOfDay}`);
  return slot.greeting;
}

/** "Bonsoir Selin !" or "Bonsoir !" (non-breaking space before "!", French style). */
export function formatGreeting(date: Date, firstName: string | null): string {
  const greeting = getGreeting(date);
  return firstName ? `${greeting} ${firstName}\u00a0!` : `${greeting}\u00a0!`;
}

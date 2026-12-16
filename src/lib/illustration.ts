// Maya's home illustration changes with the phone's local time.
// Each slot covers [start, end); a slot whose start is after its end
// crosses midnight (e.g. 22:00 -> 01:30).

export type IllustrationSlot = {
  /** Start time, "HH:MM" (inclusive). */
  start: string;
  /** End time, "HH:MM" (exclusive). */
  end: string;
  /** SVG file served from public/maya/. */
  image: string;
  /** Label shown in the app (French). */
  label: string;
};

export const ILLUSTRATION_SLOTS: readonly IllustrationSlot[] = [
  { start: "07:00", end: "09:00", image: "/maya/reveil.svg", label: "Princesse au réveil" },
  { start: "09:00", end: "12:00", image: "/maya/sieste_dos.svg", label: "Petite fleur endormie" },
  { start: "12:00", end: "14:00", image: "/maya/forme.svg", label: "Rayon de soleil" },
  { start: "14:00", end: "18:00", image: "/maya/sieste_panier.svg", label: "Douillette dans son nid" },
  { start: "18:00", end: "19:00", image: "/maya/grognon.svg", label: "Princesse boudeuse" },
  { start: "19:00", end: "22:00", image: "/maya/sieste_soir.svg", label: "Petit cœur au repos" },
  { start: "22:00", end: "01:30", image: "/maya/active_nuit.svg", label: "Petite fée de minuit" },
  { start: "01:30", end: "07:00", image: "/maya/nuit.svg", label: "Au pays des rêves" },
];

/** Converts "HH:MM" to minutes since midnight. */
export function toMinutes(time: string): number {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
}

/** True if the minute of the day falls inside the slot [start, end). */
export function isInSlot(minuteOfDay: number, slot: { start: string; end: string }): boolean {
  const start = toMinutes(slot.start);
  const end = toMinutes(slot.end);
  if (start < end) return minuteOfDay >= start && minuteOfDay < end;
  // Slot crosses midnight: late evening OR early morning.
  return minuteOfDay >= start || minuteOfDay < end;
}

/** Returns the slot for the given local time (defaults to now). */
export function getSlotAt(date: Date = new Date()): IllustrationSlot {
  const minuteOfDay = date.getHours() * 60 + date.getMinutes();
  const slot = ILLUSTRATION_SLOTS.find((s) => isInSlot(minuteOfDay, s));
  // The slots cover the whole day (checked by tests), so this never happens.
  if (!slot) throw new Error(`No illustration slot for minute ${minuteOfDay}`);
  return slot;
}

// Historique of the Agenda (past cares, with filters), its list of notes, and the weight curve of Santé.

import { BRUSHING_TITLE, CARE_CHOICE_LABELS, type AgendaEvent } from "./agenda";
import { addDays, daysBetween } from "./dateTime";
import { capitalize, currentLocale, t } from "./i18n";

/** A filter of the Historique: "all", "nails", "brushing" or "care:<name>". */
export type HistoryFilter = string;

export type FilterChoice = { key: HistoryFilter; label: string };

/** The most recent time a care was done. */
type LastCare = { key: HistoryFilter; label: string; event: AgendaEvent };

export type WeightPoint = { day: string; kg: number };

function newestFirst(events: AgendaEvent[]): AgendaEvent[] {
  return [...events].sort((a, b) => b.day.localeCompare(a.day));
}

/** Which care an event is, as the filters group them ("Gouttes" and "gouttes" together); null for a note. */
export function careKey(event: AgendaEvent): HistoryFilter | null {
  if (event.type === "nails") return "nails";
  if (event.type !== "care") return null;
  if (event.title === BRUSHING_TITLE) return "brushing";
  return `care:${(event.title ?? "").trim().toLocaleLowerCase()}`;
}

/** "Ongles", "Brossage", or the name typed for any other care. */
export function careLabel(event: AgendaEvent): string {
  const key = careKey(event);
  if (key === "nails") return CARE_CHOICE_LABELS.nails;
  if (key === "brushing") return CARE_CHOICE_LABELS.brushing;
  return event.title?.trim() || t("Soin");
}

/** The last time each care was done, most recent first. */
function lastCares(events: AgendaEvent[]): LastCare[] {
  const lasts = new Map<HistoryFilter, LastCare>();
  for (const event of newestFirst(events)) {
    const key = careKey(event);
    if (key && !lasts.has(key)) lasts.set(key, { key, label: careLabel(event), event });
  }
  return [...lasts.values()];
}

/** Tous, Ongles, Brossage, then each other care by name. */
export function filterChoices(events: AgendaEvent[]): FilterChoice[] {
  const others = lastCares(events)
    .filter((last) => last.key.startsWith("care:"))
    .map(({ key, label }) => ({ key, label }))
    .sort((a, b) => a.label.localeCompare(b.label, currentLocale()));
  return [
    { key: "all", label: t("Tous") },
    { key: "nails", label: CARE_CHOICE_LABELS.nails },
    { key: "brushing", label: CARE_CHOICE_LABELS.brushing },
    ...others,
  ];
}

/** The cares the filter keeps, most recent first. */
export function filterHistory(events: AgendaEvent[], filter: HistoryFilter): AgendaEvent[] {
  return newestFirst(events).filter((event) => {
    const key = careKey(event);
    return key !== null && (filter === "all" || key === filter);
  });
}

/** Every note, most recent first. */
export function allNotes(events: AgendaEvent[]): AgendaEvent[] {
  return newestFirst(events.filter((event) => event.type === "note"));
}

/** "Aujourd'hui", "Hier", "Il y a 5 jours", "Il y a 3 semaines", "Il y a 2 mois", "Il y a 1 an". */
export function formatSince(day: string, today: string): string {
  const days = daysBetween(day, today);
  const format = (value: number, unit: Intl.RelativeTimeFormatUnit, numeric: "auto" | "always" = "always") =>
    capitalize(new Intl.RelativeTimeFormat(currentLocale(), { numeric }).format(-value, unit));
  if (days < 14) return format(days, "day", "auto");
  if (days < 60) return format(Math.floor(days / 7), "week");
  if (days < 365) return format(Math.floor(days / 30.44), "month");
  return format(Math.floor(days / 365.25), "year");
}

/** Every weighing, oldest first. */
function weighings(events: AgendaEvent[]): WeightPoint[] {
  return events
    .flatMap((event) => (event.type === "weighing" && event.value !== null ? [{ day: event.day, kg: event.value }] : []))
    .sort((a, b) => a.day.localeCompare(b.day));
}

/** The most recent weighing, or null. */
export function lastWeighing(events: AgendaEvent[]): WeightPoint | null {
  return weighings(events).at(-1) ?? null;
}

/** The weighings of the last 12 months, oldest first, for the curve. */
export function weightCurve(events: AgendaEvent[], today: string): WeightPoint[] {
  const from = addDays(today, -365);
  return weighings(events).filter((point) => point.day >= from && point.day <= today);
}

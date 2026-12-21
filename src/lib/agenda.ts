// Agenda: everything dated about the cat, day by day.
//
// Most items are rows of the event table (checked meals are left out: there are
// several a day). Two kinds are computed, never stored:
//   - the next vaccine and deworming ("à prévoir"), from the last one done. An upcoming
//     appointment for that care replaces it, here and on Accueil; once the appointment
//     is past and nothing was recorded in Santé, the reminder comes back by itself;
//   - the end of each food's stock: it moves as soon as a purchase is recorded.

import { addDays, formatClock, toLocalDateString } from "./dateTime";
import { formatWeight } from "./emergency";
import { capitalize, formatDate, t, translated, type TextKey } from "./i18n";
import { CARE_INFO, CARE_KINDS, careStatus, type CareKind, type CareRecord } from "./health";
import type { FoodStock } from "./stock";
import { supabase } from "./supabase";

/** The event types the "+" panel adds and edits. Vaccines and dewormings are recorded in Santé. */
const EDITABLE_TYPES = ["appointment", "nails", "care", "note", "weighing"] as const;

type EditableType = (typeof EDITABLE_TYPES)[number];

export type AgendaEventType = EditableType | CareKind | "visit";

const EVENT_TYPES: readonly AgendaEventType[] = [...EDITABLE_TYPES, ...CARE_KINDS, "visit"];

/** The choices of the "+" panel. "Soin" covers nails, brushing and any other care. */
export type EntryKind = "appointment" | "care" | "note" | "weighing";

export const ENTRY_KINDS: readonly EntryKind[] = ["appointment", "care", "note", "weighing"];

export const ENTRY_LABELS: Readonly<Record<EntryKind, string>> = translated({
  appointment: "Rendez-vous",
  care: "Soin",
  note: "Remarque",
  weighing: "Pesée",
});

/** Which care: nails are their own event type; brushing is a care titled "Brossage". */
export type CareChoice = "nails" | "brushing" | "other";

export const CARE_CHOICES: readonly CareChoice[] = ["nails", "brushing", "other"];

export const CARE_CHOICE_LABELS: Readonly<Record<CareChoice, string>> = translated({
  nails: "Ongles",
  brushing: "Brossage",
  other: "Autre",
});

/** Saved as is in the database (in French), translated when shown. */
export const BRUSHING_TITLE = "Brossage";

const APPOINTMENT_TITLES = {
  vaccine: "Rendez-vous vaccin",
  deworming: "Rendez-vous vermifuge",
} as const satisfies Record<CareKind, TextKey>;

/** A row of the event table, except checked meals. */
export type AgendaEvent = {
  id: string;
  type: AgendaEventType;
  /** "YYYY-MM-DD", the phone's local day. */
  day: string;
  /** "14:30"; only meaningful for an appointment (other events have no time). */
  time: string;
  title: string | null;
  /** The care an appointment is for; null = any other reason. */
  purpose: CareKind | null;
  note: string | null;
  /** Weight in kg, for a weighing. */
  value: number | null;
  nextDate: string | null;
  authorId: string | null;
};

/** The color of a dot. */
export type AgendaCategory = "appointment" | "health" | "stock" | "care" | "weighing" | "note";

/** Order of the dots under a day, most important first. */
const CATEGORY_ORDER: readonly AgendaCategory[] = ["appointment", "health", "stock", "care", "weighing", "note"];

/** One line of a day. */
export type AgendaItem = {
  key: string;
  day: string;
  category: AgendaCategory;
  /** True for something expected around that day, not done or booked: hollow dot. */
  planned: boolean;
  title: string;
  time: string | null;
  detail: string | null;
  /** The event behind the line; null when it is computed. */
  event: AgendaEvent | null;
};

export type AgendaDot = { category: AgendaCategory; planned: boolean };

/** The fields of the "+" panel. */
export type EventDraft = {
  /** null until a choice is made: nothing is selected at first. */
  kind: EntryKind | null;
  /** For a care: which one; null until chosen. */
  care: CareChoice | null;
  day: string;
  time: string;
  purpose: CareKind | null;
  title: string;
  note: string;
  /** As typed: "4,3". */
  weight: string;
};

export const AGENDA_MESSAGES = translated({
  loadFailed: "Impossible de charger l'agenda.",
  saveFailed: "Impossible d'enregistrer. Réessaie.",
  emptyDay: "Rien ce jour-là.",
  kindMissing: "Choisis ce que tu veux ajouter.",
  careChoiceMissing: "Choisis le soin.",
  dayMissing: "Indique le jour.",
  dayInFuture: "Ce jour n'est pas encore passé.",
  timeMissing: "Indique l'heure du rendez-vous.",
  careMissing: "Indique quel soin c'était.",
  titleTooLong: "C'est un peu long : 80 caractères au plus.",
  noteMissing: "Écris ta remarque.",
  noteTooLong: "C'est un peu long : 2000 caractères au plus.",
  weightInvalid: "Indique un poids en kilos, par exemple 4,3.",
});

const MAX_WEIGHT_KG = 20;

// --- Calendar -------------------------------------------------------------

export type CalendarDay = { day: string; inMonth: boolean };

/** The whole weeks (Monday first) covering the month of a "YYYY-MM-DD" date. */
export function monthDays(isoDate: string): CalendarDay[] {
  const [year, month] = isoDate.split("-").map(Number);
  const first = new Date(year, month - 1, 1);
  const daysInMonth = new Date(year, month, 0).getDate();
  const before = (first.getDay() + 6) % 7;
  const start = addDays(toLocalDateString(first), -before);
  const count = Math.ceil((before + daysInMonth) / 7) * 7;
  return Array.from({ length: count }, (_, index) => {
    const day = addDays(start, index);
    return { day, inMonth: day.slice(0, 7) === isoDate.slice(0, 7) };
  });
}

/** The first day of the month `offset` months away: "2026-12-20", 1 → "2027-01-01". */
export function shiftMonth(isoDate: string, offset: number): string {
  const [year, month] = isoDate.split("-").map(Number);
  return toLocalDateString(new Date(year, month - 1 + offset, 1));
}

function parseDay(isoDate: string): Date {
  const [year, month, day] = isoDate.split("-").map(Number);
  return new Date(year, month - 1, day);
}

/** "Décembre 2026". */
export function formatMonth(isoDate: string): string {
  return capitalize(formatDate(parseDay(isoDate), { month: "long", year: "numeric" }));
}

/** "Dimanche 20 décembre". */
export function formatDay(isoDate: string): string {
  return capitalize(formatDate(parseDay(isoDate), { weekday: "long", day: "numeric", month: "long" }));
}

// --- Items ----------------------------------------------------------------

/** True for the events the panel can edit; vaccines and dewormings are edited in Santé. */
export function isEditable(event: AgendaEvent): boolean {
  return (EDITABLE_TYPES as readonly string[]).includes(event.type);
}

function eventCategory(type: AgendaEventType): AgendaCategory {
  if (type === "nails") return "care";
  if (type === "vaccine" || type === "deworming" || type === "visit") return "health";
  return type;
}

/** The title of an event's line, e.g. "Ongles coupés", "Rendez-vous : contrôle". */
export function eventTitle(event: AgendaEvent): string {
  switch (event.type) {
    case "appointment":
      if (event.purpose) return t(APPOINTMENT_TITLES[event.purpose]);
      return event.title ? t("Rendez-vous : {title}", { title: event.title }) : t("Rendez-vous");
    case "nails":
      return t("Ongles coupés");
    case "care":
      if (event.title === BRUSHING_TITLE) return t("Brossage");
      return event.title ?? t("Soin");
    case "note":
      return t("Remarque");
    case "weighing":
      return event.value === null ? t("Pesée") : t("Pesée : {weight}", { weight: formatWeight(event.value) });
    case "visit":
      return t("Visite chez le vétérinaire");
    case "vaccine":
    case "deworming":
      return t("{care} fait", { care: CARE_INFO[event.type].label });
  }
}

/** The vaccines and dewormings already done, as Santé uses them. */
export function careRecords(events: AgendaEvent[]): CareRecord[] {
  return events.flatMap((event) =>
    event.type === "vaccine" || event.type === "deworming"
      ? [{ id: event.id, kind: event.type, doneOn: event.day, nextDate: event.nextDate, note: event.note }]
      : [],
  );
}

/** True once the care an appointment was for is recorded, that day or later. */
function isFulfilled(appointment: AgendaEvent, events: AgendaEvent[]): boolean {
  return events.some((event) => event.type === appointment.purpose && event.day >= appointment.day);
}

/** True when an upcoming appointment is booked for that care: it replaces the reminder. */
export function hasAppointmentFor(events: AgendaEvent[], kind: CareKind, today: string): boolean {
  return events.some(
    (event) =>
      event.type === "appointment" && event.purpose === kind && event.day >= today && !isFulfilled(event, events),
  );
}

function careItems(events: AgendaEvent[], today: string): AgendaItem[] {
  const records = careRecords(events);
  return CARE_KINDS.flatMap((kind) => {
    const { nextDate } = careStatus(records, kind, today);
    if (!nextDate || hasAppointmentFor(events, kind, today)) return [];
    return [
      {
        key: `planned-${kind}`,
        day: nextDate,
        category: "health" as const,
        planned: true,
        title: t("{care} à prévoir vers le {date}", {
          care: CARE_INFO[kind].label,
          date: formatDate(parseDay(nextDate), { day: "numeric", month: "long" }),
        }),
        time: null,
        detail: null,
        event: null,
      },
    ];
  });
}

function stockItems(foods: FoodStock[], today: string): AgendaItem[] {
  return foods.flatMap((food) => {
    // daysLeft is null for a food no meal uses any more: it never runs out.
    if (!food.status.known || food.status.daysLeft === null) return [];
    const empty = food.status.level === "empty";
    return [
      {
        key: `stock-${food.productId}`,
        // No end date: today's portion is the last one.
        day: food.status.endDate ?? today,
        category: "stock" as const,
        planned: !empty,
        title: empty
          ? t("{food} : stock épuisé", { food: food.label })
          : t("{food} : fin du stock", { food: food.label }),
        time: null,
        detail: empty ? null : t("Date estimée, réserve comprise"),
        event: null,
      },
    ];
  });
}

/** Every line of the Agenda: events, next care dates and ends of stock. */
export function buildAgenda(events: AgendaEvent[], foods: FoodStock[], today: string): AgendaItem[] {
  const fromEvents = events.map((event) => ({
    key: event.id,
    day: event.day,
    category: eventCategory(event.type),
    planned: false,
    title: eventTitle(event),
    time: event.type === "appointment" ? event.time : null,
    detail: event.note,
    event,
  }));
  return [...fromEvents, ...careItems(events, today), ...stockItems(foods, today)];
}

/** The lines of one day: timed ones first, then by kind. */
export function itemsOfDay(items: AgendaItem[], day: string): AgendaItem[] {
  return items
    .filter((item) => item.day === day)
    .sort(
      (a, b) =>
        (a.time ?? "99").localeCompare(b.time ?? "99") ||
        CATEGORY_ORDER.indexOf(a.category) - CATEGORY_ORDER.indexOf(b.category),
    );
}

/** One dot per category for each day, hollow when everything in it is only planned. */
export function dotsByDay(items: AgendaItem[]): Map<string, AgendaDot[]> {
  const days = new Map<string, AgendaDot[]>();
  for (const item of items) {
    const dots = days.get(item.day) ?? [];
    const dot = dots.find((other) => other.category === item.category);
    if (dot) dot.planned = dot.planned && item.planned;
    else dots.push({ category: item.category, planned: item.planned });
    days.set(item.day, dots);
  }
  for (const dots of days.values()) {
    dots.sort((a, b) => CATEGORY_ORDER.indexOf(a.category) - CATEGORY_ORDER.indexOf(b.category));
  }
  return days;
}

/** "Ajouté par toi", "Ajouté par Maman"; null when the author is unknown. */
export function authorLabel(
  event: AgendaEvent,
  firstNames: Map<string, string | null>,
  myUserId: string | undefined,
): string | null {
  if (!event.authorId) return null;
  if (event.authorId === myUserId) return t("Ajouté par toi");
  const name = firstNames.get(event.authorId);
  return name ? t("Ajouté par {name}", { name }) : null;
}

// --- Accueil --------------------------------------------------------------

/** The Accueil lines for appointments: only the day before and the day itself. */
export function appointmentReminders(events: AgendaEvent[], today: string): { id: string; text: string }[] {
  const tomorrow = addDays(today, 1);
  return events
    .filter(
      (event) =>
        event.type === "appointment" && (event.day === today || event.day === tomorrow) && !isFulfilled(event, events),
    )
    .sort((a, b) => a.day.localeCompare(b.day) || a.time.localeCompare(b.time))
    .map((event) => ({
      id: event.id,
      text:
        event.day === today
          ? t("{event}, aujourd'hui à {time}", { event: eventTitle(event), time: event.time })
          : t("{event}, demain à {time}", { event: eventTitle(event), time: event.time }),
    }));
}

// --- Panel ----------------------------------------------------------------

/** True for what is recorded once done: its day cannot be in the future. */
export function isPastOnly(kind: EntryKind | null): boolean {
  return kind === "care" || kind === "weighing";
}

/** An empty panel for the selected day: nothing chosen yet. */
export function newDraft(day: string): EventDraft {
  return { kind: null, care: null, day, time: "", purpose: null, title: "", note: "", weight: "" };
}

function careChoiceOf(event: AgendaEvent): CareChoice | null {
  if (event.type === "nails") return "nails";
  if (event.type !== "care") return null;
  return event.title === BRUSHING_TITLE ? "brushing" : "other";
}

/** The panel filled with an event to edit. */
export function draftFrom(event: AgendaEvent): EventDraft {
  const care = careChoiceOf(event);
  return {
    kind: care ? "care" : (ENTRY_KINDS.find((kind) => kind === event.type) ?? "note"),
    care,
    day: event.day,
    time: event.time,
    purpose: event.purpose,
    title: care === "brushing" ? "" : (event.title ?? ""),
    note: event.note ?? "",
    weight: event.value === null ? "" : String(event.value).replace(".", ","),
  };
}

/** "4,3" or "4.3" → 4.3; NaN if it is not a number. */
export function parseWeight(text: string): number {
  const trimmed = text.trim().replace(",", ".");
  return /^\d+(\.\d+)?$/.test(trimmed) ? Number(trimmed) : NaN;
}

/** A French error for the panel, or null. */
export function validateDraft(draft: EventDraft, today: string): string | null {
  if (draft.kind === null) return AGENDA_MESSAGES.kindMissing;
  if (draft.kind === "care" && draft.care === null) return AGENDA_MESSAGES.careChoiceMissing;
  if (draft.day === "") return AGENDA_MESSAGES.dayMissing;
  if (isPastOnly(draft.kind) && draft.day > today) return AGENDA_MESSAGES.dayInFuture;
  if (draft.kind === "appointment" && draft.time === "") return AGENDA_MESSAGES.timeMissing;
  if (draft.care === "other" && draft.title.trim() === "") return AGENDA_MESSAGES.careMissing;
  if (draft.title.trim().length > 80) return AGENDA_MESSAGES.titleTooLong;
  if (draft.kind === "weighing") {
    const weight = parseWeight(draft.weight);
    if (!(weight > 0 && weight <= MAX_WEIGHT_KG)) return AGENDA_MESSAGES.weightInvalid;
  }
  if (draft.kind === "note" && draft.note.trim() === "") return AGENDA_MESSAGES.noteMissing;
  if (draft.note.trim().length > 2000) return AGENDA_MESSAGES.noteTooLong;
  return null;
}

/** The event columns of a valid draft; fields of another kind are left out. */
export function draftColumns(draft: EventDraft) {
  const [year, month, day] = draft.day.split("-").map(Number);
  // Without a time, noon: the day stays the same whatever the reader's time zone.
  const [hours, minutes] = draft.kind === "appointment" ? draft.time.split(":").map(Number) : [12, 0];
  const purpose = draft.kind === "appointment" ? draft.purpose : null;
  const nails = draft.kind === "care" && draft.care === "nails";
  const brushing = draft.kind === "care" && draft.care === "brushing";
  const typed = (draft.kind === "care" && draft.care === "other") || (draft.kind === "appointment" && purpose === null);
  return {
    type: nails ? "nails" : (draft.kind ?? "note"),
    occurred_at: new Date(year, month - 1, day, hours, minutes).toISOString(),
    purpose,
    title: brushing ? BRUSHING_TITLE : (typed && draft.title.trim()) || null,
    note: draft.note.trim() || null,
    value: draft.kind === "weighing" ? parseWeight(draft.weight) : null,
  };
}

// --- Database -------------------------------------------------------------

export type AgendaData = { events: AgendaEvent[]; firstNames: Map<string, string | null> };

/** Loads every event except checked meals, and the members' first names. Throws on network errors. */
export async function fetchAgenda(catId: string): Promise<AgendaData> {
  const [events, members] = await Promise.all([
    supabase
      .from("event")
      .select("id, type, occurred_at, title, purpose, note, value, next_date, author_id")
      .eq("cat_id", catId)
      .in("type", EVENT_TYPES)
      .order("occurred_at", { ascending: false }),
    supabase.from("member").select("user_id, first_name").eq("cat_id", catId),
  ]);
  if (events.error) throw events.error;
  if (members.error) throw members.error;

  return {
    events: events.data.flatMap((row) => {
      const type = EVENT_TYPES.find((known) => known === row.type);
      if (!type) return [];
      const occurredAt = new Date(row.occurred_at);
      return [
        {
          id: row.id,
          type,
          day: toLocalDateString(occurredAt),
          time: formatClock(occurredAt),
          title: row.title,
          purpose: CARE_KINDS.find((kind) => kind === row.purpose) ?? null,
          note: row.note,
          value: row.value,
          nextDate: row.next_date,
          authorId: row.author_id,
        },
      ];
    }),
    firstNames: new Map(members.data.map((row) => [row.user_id, row.first_name])),
  };
}

/** Adds an event. Returns a French error or null. */
export async function addEvent(catId: string, draft: EventDraft): Promise<string | null> {
  const { error } = await supabase.from("event").insert({ cat_id: catId, ...draftColumns(draft) });
  return error ? AGENDA_MESSAGES.saveFailed : null;
}

/** Changes an event. Returns a French error or null. */
export async function updateEvent(id: string, draft: EventDraft): Promise<string | null> {
  const { error } = await supabase.from("event").update(draftColumns(draft)).eq("id", id);
  return error ? AGENDA_MESSAGES.saveFailed : null;
}

/** Deletes an event. Returns a French error or null. */
export async function removeEvent(id: string): Promise<string | null> {
  const { error } = await supabase.from("event").delete().eq("id", id);
  return error ? AGENDA_MESSAGES.saveFailed : null;
}

/** Calls onChange whenever an event changes on another phone. Returns the function that stops listening. */
export function subscribeToAgenda(catId: string, onChange: () => void): () => void {
  const channel = supabase
    .channel(`agenda-${catId}`)
    .on("postgres_changes", { event: "*", schema: "public", table: "event" }, onChange)
    .subscribe();
  return () => {
    void supabase.removeChannel(channel);
  };
}

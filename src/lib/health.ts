// Health record, part 1: vaccine and deworming.
//
// Both are rows of the event table (type "vaccine" or "deworming"): the day it was
// done (occurred_at), the next date planned (next_date) and an optional note.
// The next date is suggested (+1 year, +3 months), can be changed, and can be left
// out (an old date added for the record).

import { daysBetween, toLocalDateString } from "./dateTime";
import { formatDate, t, translated } from "./i18n";
import { supabase } from "./supabase";

export type CareKind = "vaccine" | "deworming";

export const CARE_KINDS: readonly CareKind[] = ["vaccine", "deworming"];

export const CARE_INFO: Readonly<Record<CareKind, { label: string; frequency: string; months: number }>> = {
  vaccine: {
    get label() {
      return t("Vaccin");
    },
    get frequency() {
      return t("Tous les ans");
    },
    months: 12,
  },
  deworming: {
    get label() {
      return t("Vermifuge");
    },
    get frequency() {
      return t("Tous les 3 mois");
    },
    months: 3,
  },
};

/** A vaccine or deworming already done. */
export type CareRecord = {
  id: string;
  kind: CareKind;
  /** "YYYY-MM-DD", the phone's local day it was done. */
  doneOn: string;
  nextDate: string | null;
  note: string | null;
};

/** ok: more than 14 days left; soon: 14 or less; urgent: 3 or less; late: the date is past. */
export type CareLevel = "ok" | "soon" | "urgent" | "late";

export type CareStatus = {
  kind: CareKind;
  /** The most recent one done, null if none was recorded yet. */
  last: CareRecord | null;
  nextDate: string | null;
  /** Days until the next date (negative once it is past), null without a next date. */
  daysLeft: number | null;
  level: CareLevel;
};

export const SOON_CARE_DAYS = 14;
export const URGENT_CARE_DAYS = 3;

export const HEALTH_MESSAGES = translated({
  loadFailed: "Impossible de charger le carnet de santé.",
  saveFailed: "Impossible d'enregistrer. Réessaie.",
  doneMissing: "Indique le jour où c'était fait.",
  doneInFuture: "Ce jour n'est pas encore passé.",
  nextMissing: "Indique la prochaine date.",
  nextTooEarly: "La prochaine date doit venir après.",
  noteTooLong: "C'est un peu long : 2000 caractères au plus.",
  none: "Pas encore enregistré",
  noNext: "Pas prévu",
  noHistory: "Rien d'enregistré pour l'instant.",
});

/** "2026-12-21" plus some months, kept at the end of a shorter month: 31 Nov → 30 Nov. */
export function addMonths(isoDate: string, months: number): string {
  const [year, month, day] = isoDate.split("-").map(Number);
  const lastDay = new Date(year, month - 1 + months + 1, 0).getDate();
  return toLocalDateString(new Date(year, month - 1 + months, Math.min(day, lastDay)));
}

/** The next date suggested from the day it was done: +1 year for a vaccine, +3 months for deworming. */
export function suggestNextDate(kind: CareKind, doneOn: string): string {
  return addMonths(doneOn, CARE_INFO[kind].months);
}

export function careLevel(daysLeft: number | null): CareLevel {
  if (daysLeft === null || daysLeft > SOON_CARE_DAYS) return "ok";
  if (daysLeft < 0) return "late";
  return daysLeft <= URGENT_CARE_DAYS ? "urgent" : "soon";
}

/** Where things stand for one kind: the last one done and when the next one is due. */
export function careStatus(records: CareRecord[], kind: CareKind, today: string): CareStatus {
  const last =
    records
      .filter((record) => record.kind === kind)
      .sort((a, b) => b.doneOn.localeCompare(a.doneOn))[0] ?? null;
  const nextDate = last?.nextDate ?? null;
  const daysLeft = nextDate ? daysBetween(today, nextDate) : null;
  return { kind, last, nextDate, daysLeft, level: careLevel(daysLeft) };
}

/** "Aujourd'hui", "Demain", "Dans 5 jours", "En retard d'1 jour", "En retard de 3 jours". */
export function formatDue(daysLeft: number): string {
  if (daysLeft === 0) return t("Aujourd'hui");
  if (daysLeft === 1) return t("Demain");
  if (daysLeft > 1) return t("Dans {days} jours", { days: daysLeft });
  const late = -daysLeft;
  return late === 1 ? t("En retard d'1 jour") : t("En retard de {days} jours", { days: late });
}

/** The Accueil reminder, or null when the next date is more than 14 days away. */
export function careReminder(status: CareStatus): string | null {
  if (status.level === "ok" || status.daysLeft === null) return null;
  const label = CARE_INFO[status.kind].label;
  const { daysLeft } = status;
  if (daysLeft === 0) return t("{care} aujourd'hui", { care: label });
  if (daysLeft === 1) return t("{care} demain", { care: label });
  if (daysLeft > 1) return t("{care} dans {days} jours", { care: label, days: daysLeft });
  return -daysLeft === 1
    ? t("{care} en retard d'1 jour", { care: label })
    : t("{care} en retard de {days} jours", { care: label, days: -daysLeft });
}

/** "21 décembre" in the current year, "21 déc. 2025" otherwise. */
export function formatCareDate(isoDate: string, today: string): string {
  const [year, month, day] = isoDate.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  return year === Number(today.slice(0, 4))
    ? formatDate(date, { day: "numeric", month: "long" })
    : formatDate(date, { day: "numeric", month: "short", year: "numeric" });
}

/** A French error for the "Enregistrer" panel, or null. nextDate null: no next date planned. */
export function validateCare(doneOn: string, nextDate: string | null, note: string, today: string): string | null {
  if (doneOn === "") return HEALTH_MESSAGES.doneMissing;
  if (doneOn > today) return HEALTH_MESSAGES.doneInFuture;
  if (nextDate === "") return HEALTH_MESSAGES.nextMissing;
  if (nextDate !== null && nextDate <= doneOn) return HEALTH_MESSAGES.nextTooEarly;
  if (note.trim().length > 2000) return HEALTH_MESSAGES.noteTooLong;
  return null;
}

/** Newest first. */
export function sortHistory(records: CareRecord[]): CareRecord[] {
  return [...records].sort((a, b) => b.doneOn.localeCompare(a.doneOn));
}

// --- Database -------------------------------------------------------------

/** Loads every vaccine and deworming of the cat. Throws on network errors. */
export async function fetchCareRecords(catId: string): Promise<CareRecord[]> {
  const events = await supabase
    .from("event")
    .select("id, type, occurred_at, next_date, note")
    .eq("cat_id", catId)
    .in("type", CARE_KINDS);
  if (events.error) throw events.error;

  return events.data.map((row) => ({
    id: row.id,
    kind: row.type === "vaccine" ? "vaccine" : "deworming",
    doneOn: toLocalDateString(new Date(row.occurred_at)),
    nextDate: row.next_date,
    note: row.note,
  }));
}

/** The columns the panel fills, as stored in event. */
function careColumns(doneOn: string, nextDate: string | null, note: string) {
  const [year, month, day] = doneOn.split("-").map(Number);
  return {
    // Noon local time: the day stays the same whatever the time zone of the reader.
    occurred_at: new Date(year, month - 1, day, 12).toISOString(),
    next_date: nextDate,
    note: note.trim() === "" ? null : note.trim(),
  };
}

/** Records a vaccine or deworming. Returns a French error or null. */
export async function recordCare(
  catId: string,
  kind: CareKind,
  doneOn: string,
  nextDate: string | null,
  note: string,
): Promise<string | null> {
  const { error } = await supabase
    .from("event")
    .insert({ cat_id: catId, type: kind, ...careColumns(doneOn, nextDate, note) });
  return error ? HEALTH_MESSAGES.saveFailed : null;
}

/** Changes the date, next date or note of a line. Returns a French error or null. */
export async function updateCare(
  id: string,
  doneOn: string,
  nextDate: string | null,
  note: string,
): Promise<string | null> {
  const { error } = await supabase.from("event").update(careColumns(doneOn, nextDate, note)).eq("id", id);
  return error ? HEALTH_MESSAGES.saveFailed : null;
}

/** Deletes a line recorded by mistake. Returns a French error or null. */
export async function removeCare(id: string): Promise<string | null> {
  const { error } = await supabase.from("event").delete().eq("id", id);
  return error ? HEALTH_MESSAGES.saveFailed : null;
}

/** Calls onChange whenever an event changes on another phone. Returns the function that stops listening. */
export function subscribeToHealth(catId: string, onChange: () => void): () => void {
  const channel = supabase
    .channel(`health-${catId}`)
    .on("postgres_changes", { event: "*", schema: "public", table: "event" }, onChange)
    .subscribe();
  return () => {
    void supabase.removeChannel(channel);
  };
}

// Today's date and time shown on the home screen, in the app's language, at the phone's local time.

import { capitalize, formatDate } from "./i18n";

/** "Jeudi 17 décembre". */
export function formatToday(now: Date): string {
  return capitalize(formatDate(now, { weekday: "long", day: "numeric", month: "long" }));
}

/** "00:13". */
export function formatClock(now: Date): string {
  return formatDate(now, { hour: "2-digit", minute: "2-digit" });
}

/** Milliseconds until the next whole minute (so a clock changes exactly on time). */
export function msUntilNextMinute(now: Date): number {
  return 60_000 - (now.getSeconds() * 1000 + now.getMilliseconds());
}

/** "2026-12-17" for the phone's local calendar day (not UTC). */
export function toLocalDateString(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

/** Calendar date as a UTC day number, so day differences ignore summer time. */
function dayNumber(isoDate: string): number {
  const [year, month, day] = isoDate.split("-").map(Number);
  return Date.UTC(year, month - 1, day) / 86_400_000;
}

/** Whole days from one "YYYY-MM-DD" date to another (negative if `to` is earlier). */
export function daysBetween(from: string, to: string): number {
  return dayNumber(to) - dayNumber(from);
}

/** "2026-12-17" plus a number of days: "2026-12-24". */
export function addDays(isoDate: string, days: number): string {
  const [year, month, day] = isoDate.split("-").map(Number);
  return toLocalDateString(new Date(year, month - 1, day + days));
}

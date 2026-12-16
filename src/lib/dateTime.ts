// Today's date and time shown on the home screen, in French, at the phone's local time.

const dateFormat = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long" });
const timeFormat = new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit" });

/** "Jeudi 17 décembre". */
export function formatToday(now: Date): string {
  const text = dateFormat.format(now);
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** "00:13". */
export function formatClock(now: Date): string {
  return timeFormat.format(now);
}

/** Milliseconds until the next whole minute (so a clock changes exactly on time). */
export function msUntilNextMinute(now: Date): number {
  return 60_000 - (now.getSeconds() * 1000 + now.getMilliseconds());
}

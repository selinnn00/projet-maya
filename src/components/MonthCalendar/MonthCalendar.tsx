import { formatDay, formatMonth, monthDays, type AgendaCategory, type AgendaDot } from "../../lib/agenda";
import styles from "./MonthCalendar.module.css";
import { formatDate, t, type TextKey } from "../../lib/i18n";

type Props = {
  /** Any "YYYY-MM-DD" day of the month shown. */
  month: string;
  today: string;
  selected: string;
  dots: Map<string, AgendaDot[]>;
  onSelect: (day: string) => void;
  /** Called with -1 (previous month) or 1 (next month). */
  onShift: (offset: number) => void;
};

/** "L M M J V S D" in French, "P S Ç P C C P" in Turkish: the week from a known Monday. */
function weekdayLetters(): string[] {
  return Array.from({ length: 7 }, (_, index) => formatDate(new Date(2024, 0, 1 + index), { weekday: "narrow" }));
}

/** More dots than this do not fit under a day on a small phone. */
const MAX_DOTS = 4;

const DOT_WORDS = {
  appointment: "rendez-vous",
  health: "santé",
  stock: "stock",
  care: "soin",
  weighing: "pesée",
  note: "remarque",
} as const satisfies Record<AgendaCategory, TextKey>;

/** "Lundi 21 décembre, rendez-vous, santé à prévoir", read by VoiceOver. */
function dayLabel(day: string, dots: AgendaDot[]): string {
  return [
    formatDay(day),
    ...dots.map((dot) =>
      dot.planned ? t("{kind} à prévoir", { kind: t(DOT_WORDS[dot.category]) }) : t(DOT_WORDS[dot.category]),
    ),
  ].join(", ");
}

/** A month, Monday first, with colored dots under the days: full = done or booked, hollow = expected. */
export function MonthCalendar({ month, today, selected, dots, onSelect, onShift }: Props) {
  return (
    <section className={styles.card} aria-label={t("Calendrier")}>
      <div className={styles.header}>
        <button type="button" className={styles.arrow} onClick={() => onShift(-1)} aria-label={t("Mois précédent")}>
          ‹
        </button>
        <h2 className={styles.month} aria-live="polite">
          {formatMonth(month)}
        </h2>
        <button type="button" className={styles.arrow} onClick={() => onShift(1)} aria-label={t("Mois suivant")}>
          ›
        </button>
      </div>

      <div className={styles.grid}>
        {weekdayLetters().map((letter, index) => (
          <span key={index} className={styles.weekday} aria-hidden="true">
            {letter}
          </span>
        ))}
        {monthDays(month).map(({ day, inMonth }) => {
          const dayDots = dots.get(day) ?? [];
          const classes = [
            styles.day,
            inMonth ? "" : styles.outside,
            day === today ? styles.today : "",
            day === selected ? styles.selected : "",
          ];
          return (
            <button
              key={day}
              type="button"
              className={classes.filter(Boolean).join(" ")}
              onClick={() => onSelect(day)}
              aria-label={dayLabel(day, dayDots)}
              aria-pressed={day === selected}
              aria-current={day === today ? "date" : undefined}
            >
              <span className={styles.number}>{Number(day.slice(8))}</span>
              <span className={styles.dots}>
                {dayDots.slice(0, MAX_DOTS).map((dot) => (
                  <CategoryDot key={dot.category} {...dot} />
                ))}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

/** The colored dot of a kind of event, also used in the list of the day. */
export function CategoryDot({ category, planned }: AgendaDot) {
  return <span className={`${styles.dot} ${styles[category]} ${planned ? styles.planned : ""}`} aria-hidden="true" />;
}

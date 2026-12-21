import { useState } from "react";
import { Link } from "react-router";
import { BottomSheet } from "../../components/BottomSheet/BottomSheet";
import { EventForm } from "../../components/EventForm/EventForm";
import { CategoryDot, MonthCalendar } from "../../components/MonthCalendar/MonthCalendar";
import {
  AGENDA_MESSAGES,
  addEvent,
  authorLabel,
  buildAgenda,
  dotsByDay,
  draftFrom,
  formatDay,
  isEditable,
  itemsOfDay,
  newDraft,
  removeEvent,
  shiftMonth,
  updateEvent,
  type AgendaEvent,
  type AgendaItem,
} from "../../lib/agenda";
import { CAT_MESSAGES } from "../../lib/cat";
import { toLocalDateString } from "../../lib/dateTime";
import { useAgenda } from "../../lib/useAgenda";
import { useMyCat } from "../../lib/useMyCat";
import { useNow } from "../../lib/useNow";
import { useSession } from "../../lib/useSession";
import { useShopping } from "../../lib/useShopping";
import styles from "./Agenda.module.css";
import { t } from "../../lib/i18n";

/** The open panel: a new event on the selected day, or an event to edit. */
type Panel = { mode: "new" } | { mode: "edit"; event: AgendaEvent } | null;

/** Agenda: the month with its dots, then the selected day (today at first). */
export function Agenda() {
  const { session } = useSession();
  const myUserId = session?.user.id;
  const now = useNow();
  const today = toLocalDateString(now);
  const myCat = useMyCat();
  const catId = myCat.status === "ready" ? myCat.cat?.id : undefined;
  const { state, reload } = useAgenda(catId);
  const { state: shopping } = useShopping(catId, myUserId, now);
  // null = today, so the page follows the date if it stays open past midnight.
  const [picked, setPicked] = useState<string | null>(null);
  const [panel, setPanel] = useState<Panel>(null);

  const selected = picked ?? today;
  const foods = shopping.status === "ready" ? shopping.foods : [];
  const items = state.status === "ready" ? buildAgenda(state.events, foods, today) : [];
  const dayItems = itemsOfDay(items, selected);

  function shift(offset: number) {
    const month = shiftMonth(selected, offset);
    // Back on the current month: today, otherwise the first day.
    setPicked(month.slice(0, 7) === today.slice(0, 7) ? null : month);
  }

  function done() {
    setPanel(null);
    reload();
  }

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <h1 className={styles.title}>{t("Agenda")}</h1>
        {selected !== today && (
          <button type="button" className={styles.todayButton} onClick={() => setPicked(null)}>
            {t("Aujourd'hui")}
          </button>
        )}
        {catId && (
          <Link className={styles.history} to="/agenda/notes" viewTransition aria-label={t("Remarques")}>
            <NotepadIcon />
          </Link>
        )}
        {catId && (
          <Link className={styles.history} to="/agenda/history" viewTransition aria-label={t("Historique")}>
            <PawIcon />
          </Link>
        )}
        {catId && (
          <button type="button" className={styles.add} onClick={() => setPanel({ mode: "new" })} aria-label={t("Ajouter")}>
            +
          </button>
        )}
      </header>

      {myCat.status === "error" && <p className={styles.error}>{CAT_MESSAGES.loadFailed}</p>}
      {myCat.status === "ready" && !myCat.cat && <p className={styles.muted}>{CAT_MESSAGES.noAccess}</p>}

      {catId && (
        <>
          <MonthCalendar
            month={selected}
            today={today}
            selected={selected}
            dots={dotsByDay(items)}
            onSelect={(day) => setPicked(day === today ? null : day)}
            onShift={shift}
          />

          <section className={styles.card} aria-labelledby="day-title">
            <h2 id="day-title" className={styles.dayTitle}>
              {formatDay(selected)}
            </h2>
            {state.status === "loading" && <p className={styles.muted}>{t("Chargement…")}</p>}
            {state.status === "error" && (
              <p className={styles.error} role="alert">
                {AGENDA_MESSAGES.loadFailed}
              </p>
            )}
            {state.status === "ready" && dayItems.length === 0 && (
              <p className={styles.muted}>{AGENDA_MESSAGES.emptyDay}</p>
            )}
            {state.status === "ready" && dayItems.length > 0 && (
              <ul className={styles.items}>
                {dayItems.map((item) => (
                  <li key={item.key} className={styles.item}>
                    <DayLine
                      item={item}
                      author={item.event && authorLabel(item.event, state.firstNames, myUserId)}
                      onEdit={(event) => setPanel({ mode: "edit", event })}
                    />
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}

      <BottomSheet
        open={panel !== null}
        title={panel?.mode === "edit" ? t("Modifier") : t("Ajouter")}
        onClose={() => setPanel(null)}
      >
        {panel?.mode === "new" && catId && (
          <EventForm
            initial={newDraft(selected)}
            today={today}
            onSave={(draft) => addEvent(catId, draft)}
            onDone={done}
          />
        )}
        {panel?.mode === "edit" && (
          <EventForm
            key={panel.event.id}
            initial={draftFrom(panel.event)}
            today={today}
            onSave={(draft) => updateEvent(panel.event.id, draft)}
            onRemove={() => removeEvent(panel.event.id)}
            onDone={done}
          />
        )}
      </BottomSheet>
    </main>
  );
}

/** A cat's paw: four toes above a pad. */
function PawIcon() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true">
      <ellipse cx="5" cy="10" rx="2.2" ry="2.8" />
      <ellipse cx="9.3" cy="5.6" rx="2.2" ry="2.9" />
      <ellipse cx="14.7" cy="5.6" rx="2.2" ry="2.9" />
      <ellipse cx="19" cy="10" rx="2.2" ry="2.8" />
      <path d="M12 11c-3 0-6.5 4-6.5 6.6 0 1.9 1.5 2.6 3 2.6 1.4 0 2.3-.8 3.5-.8s2.1.8 3.5.8c1.5 0 3-.7 3-2.6C18.5 15 15 11 12 11z" />
    </svg>
  );
}

/** A notepad: a sheet with lines and a spiral on top. */
function NotepadIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="20"
      height="20"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="5" y="4" width="14" height="17" rx="2.5" />
      <path d="M9 2.5v3M12 2.5v3M15 2.5v3M8.5 11h7M8.5 15h5" />
    </svg>
  );
}

type LineProps = { item: AgendaItem; author: string | null; onEdit: (event: AgendaEvent) => void };

/** One line of the day: opens the panel, or the page where it is managed (Santé, Stocks). */
function DayLine({ item, author, onEdit }: LineProps) {
  const { event } = item;
  const content = (
    <>
      <CategoryDot category={item.category} planned={item.planned} />
      <span className={styles.text}>
        <span className={styles.itemTitle}>
          {item.time && <time className={styles.time}>{item.time}</time>}
          {item.title}
        </span>
        {item.detail && <span className={styles.detail}>{item.detail}</span>}
        {author && <span className={styles.author}>{author}</span>}
      </span>
      <span className={styles.chevron} aria-hidden="true">
        ›
      </span>
    </>
  );

  if (event && isEditable(event)) {
    return (
      <button type="button" className={styles.line} onClick={() => onEdit(event)}>
        {content}
      </button>
    );
  }
  return (
    <Link className={styles.line} to={item.category === "stock" ? "/stock" : "/health"} viewTransition>
      {content}
    </Link>
  );
}

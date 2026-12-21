import { useState } from "react";
import { BackLink } from "../../components/BackLink/BackLink";
import { BottomSheet } from "../../components/BottomSheet/BottomSheet";
import { EventForm } from "../../components/EventForm/EventForm";
import { CategoryDot } from "../../components/MonthCalendar/MonthCalendar";
import {
  AGENDA_MESSAGES,
  authorLabel,
  draftFrom,
  eventTitle,
  removeEvent,
  updateEvent,
  type AgendaEvent,
} from "../../lib/agenda";
import { CAT_MESSAGES } from "../../lib/cat";
import { allNotes, filterChoices, filterHistory, formatSince, type HistoryFilter } from "../../lib/careHistory";
import { toLocalDateString } from "../../lib/dateTime";
import { formatCareDate } from "../../lib/health";
import { t } from "../../lib/i18n";
import { useAgenda } from "../../lib/useAgenda";
import { useMyCat } from "../../lib/useMyCat";
import { useNow } from "../../lib/useNow";
import { useSession } from "../../lib/useSession";
import agenda from "../Agenda/Agenda.module.css";
import styles from "./CareHistory.module.css";

type Props = {
  /** cares: the paw of the Agenda, every care with filters. notes: its notepad, every note. */
  list: "cares" | "notes";
};

/** A list opened from the Agenda header, most recent first; tapping a line opens it to edit or delete. */
export function CareHistory({ list }: Props) {
  const { session } = useSession();
  const myUserId = session?.user.id;
  const today = toLocalDateString(useNow());
  const myCat = useMyCat();
  const catId = myCat.status === "ready" ? myCat.cat?.id : undefined;
  const { state, reload } = useAgenda(catId);
  const [filter, setFilter] = useState<HistoryFilter>("all");
  const [editing, setEditing] = useState<AgendaEvent | null>(null);

  const notes = list === "notes";
  const events = state.status === "ready" ? state.events : [];
  const choices = filterChoices(events);
  // A filter whose last care was deleted is gone: back to Tous.
  const active = choices.some((choice) => choice.key === filter) ? filter : "all";
  const lines = notes ? allNotes(events) : filterHistory(events, active);
  const title = notes ? t("Remarques") : t("Historique");

  function done() {
    setEditing(null);
    reload();
  }

  return (
    <main className={styles.page}>
      <BackLink to="/agenda" />
      <h1 className={styles.title}>{title}</h1>

      {myCat.status === "error" && <p className={agenda.error}>{CAT_MESSAGES.loadFailed}</p>}
      {myCat.status === "ready" && !myCat.cat && <p className={agenda.muted}>{CAT_MESSAGES.noAccess}</p>}
      {catId && state.status === "loading" && <p className={agenda.muted}>{t("Chargement…")}</p>}
      {state.status === "error" && (
        <p className={agenda.error} role="alert">
          {AGENDA_MESSAGES.loadFailed}
        </p>
      )}

      {state.status === "ready" && (
        <>
          {!notes && (
            <div className={styles.filters} role="group" aria-label={t("Filtrer")}>
              {choices.map((choice) => (
                <button
                  key={choice.key}
                  type="button"
                  className={`${styles.filter} ${choice.key === active ? styles.selected : ""}`}
                  aria-pressed={choice.key === active}
                  onClick={() => setFilter(choice.key)}
                >
                  {choice.label}
                </button>
              ))}
            </div>
          )}

          <section className={agenda.card} aria-label={title}>
            {lines.length === 0 ? (
              <p className={agenda.muted}>
                {notes ? t("Aucune remarque pour l'instant.") : t("Aucun soin pour l'instant.")}
              </p>
            ) : (
              <ul className={agenda.items}>
                {lines.map((event) => {
                  // Who wrote a note matters; for a care, the date is enough.
                  const author = notes ? authorLabel(event, state.firstNames, myUserId) : null;
                  const date = formatCareDate(event.day, today);
                  return (
                    <li key={event.id} className={agenda.item}>
                      <button type="button" className={agenda.line} onClick={() => setEditing(event)}>
                        <CategoryDot category={notes ? "note" : "care"} planned={false} />
                        <span className={agenda.text}>
                          <span className={agenda.itemTitle}>{eventTitle(event)}</span>
                          {event.note && <span className={agenda.detail}>{event.note}</span>}
                          <span className={agenda.author}>{author ? `${date} · ${author}` : date}</span>
                        </span>
                        {!notes && <span className={styles.since}>{formatSince(event.day, today)}</span>}
                        <span className={agenda.chevron} aria-hidden="true">
                          ›
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </>
      )}

      <BottomSheet open={editing !== null} title={t("Modifier")} onClose={() => setEditing(null)}>
        {editing && (
          <EventForm
            key={editing.id}
            initial={draftFrom(editing)}
            today={today}
            onSave={(draft) => updateEvent(editing.id, draft)}
            onRemove={() => removeEvent(editing.id)}
            onDone={done}
          />
        )}
      </BottomSheet>
    </main>
  );
}

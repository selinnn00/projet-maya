import { useState } from "react";
import { BottomSheet } from "../../components/BottomSheet/BottomSheet";
import { CareForm } from "../../components/CareForm/CareForm";
import { WeightChart } from "../../components/WeightChart/WeightChart";
import { careRecords } from "../../lib/agenda";
import { lastWeighing, weightCurve, type WeightPoint } from "../../lib/careHistory";
import { CAT_MESSAGES } from "../../lib/cat";
import { toLocalDateString } from "../../lib/dateTime";
import {
  CARE_INFO,
  CARE_KINDS,
  HEALTH_MESSAGES,
  careStatus,
  formatCareDate,
  formatDue,
  recordCare,
  removeCare,
  sortHistory,
  updateCare,
  type CareKind,
  type CareRecord,
  type CareStatus,
} from "../../lib/health";
import { formatWeight } from "../../lib/emergency";
import { useAgenda } from "../../lib/useAgenda";
import { useMyCat } from "../../lib/useMyCat";
import { useNow } from "../../lib/useNow";
import styles from "./Health.module.css";
import { t, type TextKey } from "../../lib/i18n";

const RECORD_LABELS = {
  vaccine: "Enregistrer un vaccin",
  deworming: "Enregistrer un vermifuge",
} as const satisfies Record<CareKind, TextKey>;

/** The open panel: a new vaccine or deworming, or a line of the history to edit. */
type Panel = { mode: "new"; kind: CareKind } | { mode: "edit"; record: CareRecord } | null;

/** Santé: vaccine and deworming (next date, last one), the weight curve, then the history. */
export function Health() {
  const today = toLocalDateString(useNow());
  const myCat = useMyCat();
  const catId = myCat.status === "ready" ? myCat.cat?.id : undefined;
  // The same data as the Agenda (cached between screens): vaccines, dewormings and weighings.
  const { state, reload } = useAgenda(catId);
  const records = state.status === "ready" ? careRecords(state.events) : [];
  const [panel, setPanel] = useState<Panel>(null);
  const panelKind = panel ? (panel.mode === "new" ? panel.kind : panel.record.kind) : null;

  function done() {
    setPanel(null);
    reload();
  }

  return (
    <main className={styles.page}>
      <h1 className={styles.title}>{t("Santé")}</h1>

      {myCat.status === "error" && <p className={styles.error}>{CAT_MESSAGES.loadFailed}</p>}
      {myCat.status === "ready" && !myCat.cat && <p className={styles.muted}>{CAT_MESSAGES.noAccess}</p>}
      {catId && state.status === "loading" && <p className={styles.muted}>{t("Chargement…")}</p>}
      {state.status === "error" && (
        <p className={styles.error} role="alert">
          {HEALTH_MESSAGES.loadFailed}
        </p>
      )}

      {state.status === "ready" && (
        <>
          {CARE_KINDS.map((kind) => (
            <CareCard
              key={kind}
              status={careStatus(records, kind, today)}
              today={today}
              onRecord={() => setPanel({ mode: "new", kind })}
            />
          ))}
          <WeightCard
            last={lastWeighing(state.events)}
            curve={weightCurve(state.events, today)}
            today={today}
          />
          <History
            records={sortHistory(records)}
            today={today}
            onEdit={(record) => setPanel({ mode: "edit", record })}
          />
        </>
      )}

      <BottomSheet
        open={panel !== null}
        title={
          panel && panelKind
            ? panel.mode === "edit"
              ? t("Modifier · {care}", { care: CARE_INFO[panelKind].label })
              : CARE_INFO[panelKind].label
            : ""
        }
        onClose={() => setPanel(null)}
      >
        {panel?.mode === "new" && catId && (
          <CareForm
            // A fresh form each time it opens, with today's date.
            key={`new-${panel.kind}-${today}`}
            kind={panel.kind}
            today={today}
            onSave={(doneOn, nextDate, note) => recordCare(catId, panel.kind, doneOn, nextDate, note)}
            onDone={done}
          />
        )}
        {panel?.mode === "edit" && (
          <CareForm
            key={`edit-${panel.record.id}`}
            kind={panel.record.kind}
            today={today}
            initial={panel.record}
            onSave={(doneOn, nextDate, note) => updateCare(panel.record.id, doneOn, nextDate, note)}
            onRemove={() => removeCare(panel.record.id)}
            onDone={done}
          />
        )}
      </BottomSheet>
    </main>
  );
}

type CardProps = { status: CareStatus; today: string; onRecord: () => void };

/** One kind: the next date in big, the last one on the right, a banner when it is close. */
function CareCard({ status, today, onRecord }: CardProps) {
  const info = CARE_INFO[status.kind];
  const banner = status.level !== "ok" && status.daysLeft !== null ? formatDue(status.daysLeft) : null;

  return (
    <section className={`${styles.card} ${styles[status.level]}`} aria-label={info.label}>
      {banner && <p className={styles.banner}>{banner}</p>}
      <h2 className={styles.cardTitle}>{info.label}</h2>
      <p className={styles.frequency}>{info.frequency}</p>

      {status.last ? (
        <div className={styles.dates}>
          <p className={styles.next}>
            <span className={styles.dateLabel}>{t("Prochain")}</span>
            <span className={styles.nextValue}>
              {status.nextDate ? formatCareDate(status.nextDate, today) : HEALTH_MESSAGES.noNext}
            </span>
          </p>
          <p className={styles.last}>
            {status.level === "ok" && status.daysLeft !== null && (
              <span className={styles.lastDue}>{formatDue(status.daysLeft)}</span>
            )}
            <span>
              {t("Dernier")} <strong className={styles.lastValue}>{formatCareDate(status.last.doneOn, today)}</strong>
            </span>
          </p>
        </div>
      ) : (
        <p className={styles.muted}>{HEALTH_MESSAGES.none}</p>
      )}

      <button type="button" className={styles.primary} onClick={onRecord}>
        {t(RECORD_LABELS[status.kind])}
      </button>
    </section>
  );
}

type WeightProps = { last: WeightPoint | null; curve: WeightPoint[]; today: string };

/** The last weight in big, then its curve over 12 months (from 2 weighings). Weighings are added in the Agenda. */
function WeightCard({ last, curve, today }: WeightProps) {
  return (
    <section className={styles.card} aria-labelledby="weight-title">
      <h2 id="weight-title" className={styles.cardTitle}>
        {t("Poids")}
      </h2>
      {last ? (
        <>
          <p className={styles.weight}>
            <span className={styles.weightValue}>{formatWeight(last.kg)}</span>
            <span className={styles.weightDate}>{formatCareDate(last.day, today)}</span>
          </p>
          {curve.length >= 2 && <WeightChart points={curve} today={today} />}
        </>
      ) : (
        <p className={styles.muted}>{t("Aucune pesée pour l'instant. Ajoute-en une depuis l'Agenda.")}</p>
      )}
    </section>
  );
}

function ChevronIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <path d="M9 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

type HistoryProps = {
  records: CareRecord[];
  today: string;
  onEdit: (record: CareRecord) => void;
};

/** Every vaccine and deworming, newest first; tapping a line opens it to edit or delete. */
function History({ records, today, onEdit }: HistoryProps) {
  return (
    <section className={styles.card} aria-labelledby="history-title">
      <h2 id="history-title" className={styles.cardTitle}>
        {t("Historique")}
      </h2>
      {records.length === 0 ? (
        <p className={styles.muted}>{HEALTH_MESSAGES.noHistory}</p>
      ) : (
        <ul className={styles.history}>
          {records.map((record) => (
            <li key={record.id} className={styles.historyItem}>
              <button
                type="button"
                className={styles.historyRow}
                onClick={() => onEdit(record)}
                aria-label={t("Modifier : {care} du {date}", { care: CARE_INFO[record.kind].label, date: formatCareDate(record.doneOn, today) })}
              >
                <span className={styles.historyText}>
                  <span className={styles.historyKind}>{CARE_INFO[record.kind].label}</span>
                  {record.note && <span className={styles.historyDetail}>{record.note}</span>}
                </span>
                <span className={styles.historyDate}>{formatCareDate(record.doneOn, today)}</span>
                <span className={styles.chevron}>
                  <ChevronIcon />
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

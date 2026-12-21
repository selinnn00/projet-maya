import { useState, type FormEvent } from "react";
import { suggestNextDate, validateCare, type CareKind, type CareRecord } from "../../lib/health";
import own from "./CareForm.module.css";
import styles from "../StockForm/StockForm.module.css";
import { t, type TextKey } from "../../lib/i18n";

type Props = {
  kind: CareKind;
  /** "YYYY-MM-DD": the phone's local day. */
  today: string;
  /** Saves it (nextDate null: none planned); returns a French error or null. */
  onSave: (doneOn: string, nextDate: string | null, note: string) => Promise<string | null>;
  /** Called once saved or deleted, to close the panel and reload. */
  onDone: () => void;
  /** Editing a line of the history: its values to start from. */
  initial?: CareRecord;
  /** Editing only: deletes the line; returns a French error or null. */
  onRemove?: () => Promise<string | null>;
};

const HINTS = {
  vaccine: "Proposée : 1 an après. Change-la si le vétérinaire a dit autre chose.",
  deworming: "Proposée : 3 mois après. Change-la si le vétérinaire a dit autre chose.",
} as const satisfies Record<CareKind, TextKey>;

/**
 * "Enregistrer un vaccin / un vermifuge": the day, the next date (suggested, can be
 * left out), a note. With `initial`, edits a line of the history: only its day and
 * note (its next date is kept as it was), and it can be deleted.
 */
export function CareForm({ kind, today, onSave, onDone, initial, onRemove }: Props) {
  const editing = initial !== undefined;
  const [doneOn, setDoneOn] = useState(initial?.doneOn ?? today);
  const [nextDate, setNextDate] = useState(() => suggestNextDate(kind, today));
  // Unticked for an old date added for the record: no next date then.
  const [planNext, setPlanNext] = useState(true);
  const [note, setNote] = useState(initial?.note ?? "");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);

  async function remove() {
    if (!onRemove) return;
    if (!confirmRemove) {
      setConfirmRemove(true);
      return;
    }
    setBusy(true);
    const failed = await onRemove();
    setBusy(false);
    if (failed) setError(failed);
    else onDone();
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const next = planNext ? nextDate : null;
    // Editing leaves the next date out of the panel: it is only checked for a new one.
    const invalid = validateCare(doneOn, editing ? null : next, note, today);
    if (invalid) {
      setError(invalid);
      return;
    }
    setBusy(true);
    const failed = await onSave(doneOn, editing ? initial.nextDate : next, note);
    setBusy(false);
    if (failed) setError(failed);
    else onDone();
  }

  return (
    <form className={styles.form} onSubmit={(event) => void submit(event)} noValidate>
      <label className={styles.field}>
        <span className={styles.label}>{t("Fait le")}</span>
        <input
          className={styles.input}
          type="date"
          value={doneOn}
          max={today}
          onChange={(event) => {
            const day = event.target.value;
            setDoneOn(day);
            // The next date follows the day it was done.
            if (day && !editing) setNextDate(suggestNextDate(kind, day));
            setError(null);
          }}
        />
      </label>

      {!editing && (
        <>
          <label className={own.toggle}>
            <input
              className={own.checkbox}
              type="checkbox"
              checked={planNext}
              onChange={(event) => {
                setPlanNext(event.target.checked);
                setError(null);
              }}
            />
            {t("Prévoir le prochain")}
          </label>

          {planNext && (
            <label className={styles.field}>
              <span className={styles.label}>{t("Prochain")}</span>
              <input
                className={styles.input}
                type="date"
                value={nextDate}
                min={doneOn}
                onChange={(event) => {
                  setNextDate(event.target.value);
                  setError(null);
                }}
              />
              <span className={styles.hint}>{t(HINTS[kind])}</span>
            </label>
          )}
        </>
      )}

      <label className={styles.field}>
        <span className={styles.label}>{t("Remarque (facultatif)")}</span>
        <input
          className={styles.input}
          type="text"
          value={note}
          maxLength={2000}
          onChange={(event) => {
            setNote(event.target.value);
            setError(null);
          }}
        />
        <span className={styles.hint}>{kind === "vaccine" ? t("Le nom du vaccin…") : t("Le nom du produit, la dose…")}</span>
      </label>

      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}

      <button type="submit" className={styles.save} disabled={busy}>
        {t("Enregistrer")}
      </button>

      {onRemove && (
        <button type="button" className={own.remove} onClick={() => void remove()} disabled={busy}>
          {confirmRemove ? t("Confirmer la suppression") : t("Supprimer")}
        </button>
      )}
    </form>
  );
}

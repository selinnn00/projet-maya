import { useState, type FormEvent } from "react";
import {
  CARE_CHOICES,
  CARE_CHOICE_LABELS,
  ENTRY_KINDS,
  ENTRY_LABELS,
  isPastOnly,
  validateDraft,
  type CareChoice,
  type EntryKind,
  type EventDraft,
} from "../../lib/agenda";
import type { CareKind } from "../../lib/health";
import care from "../CareForm/CareForm.module.css";
import styles from "../StockForm/StockForm.module.css";
import own from "./EventForm.module.css";
import { t, type TextKey } from "../../lib/i18n";

type Props = {
  initial: EventDraft;
  /** "YYYY-MM-DD": the phone's local day. */
  today: string;
  /** Saves it; returns a French error or null. */
  onSave: (draft: EventDraft) => Promise<string | null>;
  /** Called once saved or deleted, to close the panel and reload. */
  onDone: () => void;
  /** Editing only: deletes the event; returns a French error or null. */
  onRemove?: () => Promise<string | null>;
};

const PURPOSES: readonly { value: CareKind | null; label: TextKey }[] = [
  { value: "vaccine", label: "Vaccin" },
  { value: "deworming", label: "Vermifuge" },
  { value: null, label: "Autre" },
];

/**
 * "Ajouter" to the Agenda: nothing is chosen at first, the fields appear once a kind is
 * picked. Editing an event: its kind is fixed (the care can change) and it can be deleted.
 */
export function EventForm({ initial, today, onSave, onDone, onRemove }: Props) {
  const [draft, setDraft] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const { kind } = draft;

  function change(fields: Partial<EventDraft>) {
    setDraft((previous) => ({ ...previous, ...fields }));
    setError(null);
  }

  function changeKind(next: EntryKind) {
    // A care or a weighing is recorded once done: never on a future day.
    if (next === kind) return;
    change({ kind: next, care: null, day: isPastOnly(next) && draft.day > today ? today : draft.day });
  }

  async function run(action: () => Promise<string | null>) {
    setBusy(true);
    const failed = await action();
    setBusy(false);
    if (failed) setError(failed);
    else onDone();
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const invalid = validateDraft(draft, today);
    if (invalid) setError(invalid);
    else await run(() => onSave(draft));
  }

  async function remove() {
    if (!onRemove) return;
    if (confirmRemove) await run(onRemove);
    else setConfirmRemove(true);
  }

  return (
    <form className={styles.form} onSubmit={(event) => void submit(event)} noValidate>
      {!onRemove && (
        <div className={own.kinds} role="group" aria-label={t("Que veux-tu ajouter ?")}>
          {ENTRY_KINDS.map((value) => (
            <button
              key={value}
              type="button"
              className={`${styles.choice} ${value === kind ? styles.selected : ""}`}
              aria-pressed={value === kind}
              onClick={() => changeKind(value)}
            >
              {ENTRY_LABELS[value]}
            </button>
          ))}
        </div>
      )}

      {kind === "care" && (
        <div className={styles.field} role="group" aria-labelledby="care-label">
          <span id="care-label" className={styles.label}>
            {t("Quel soin ?")}
          </span>
          <div className={own.three}>
            {CARE_CHOICES.map((value: CareChoice) => (
              <button
                key={value}
                type="button"
                className={`${styles.choice} ${value === draft.care ? styles.selected : ""}`}
                aria-pressed={value === draft.care}
                onClick={() => change({ care: value })}
              >
                {CARE_CHOICE_LABELS[value]}
              </button>
            ))}
          </div>
        </div>
      )}

      {kind === "appointment" && (
        <div className={styles.field} role="group" aria-labelledby="purpose-label">
          <span id="purpose-label" className={styles.label}>
            {t("C'est pour")}
          </span>
          <div className={own.three}>
            {PURPOSES.map(({ value, label }) => (
              <button
                key={label}
                type="button"
                className={`${styles.choice} ${value === draft.purpose ? styles.selected : ""}`}
                aria-pressed={value === draft.purpose}
                onClick={() => change({ purpose: value })}
              >
                {t(label)}
              </button>
            ))}
          </div>
        </div>
      )}

      {((kind === "care" && draft.care === "other") || (kind === "appointment" && draft.purpose === null)) && (
        <label className={styles.field}>
          <span className={styles.label}>{kind === "care" ? t("Lequel ?") : t("Motif (facultatif)")}</span>
          <input
            className={styles.input}
            type="text"
            value={draft.title}
            maxLength={80}
            placeholder={kind === "care" ? t("Gouttes dans les yeux…") : t("Contrôle…")}
            onChange={(event) => change({ title: event.target.value })}
          />
        </label>
      )}

      {kind !== null && (
        <>
          <div className={own.when}>
            <label className={styles.field}>
              <span className={styles.label}>{t("Jour")}</span>
              <input
                className={styles.input}
                type="date"
                value={draft.day}
                max={isPastOnly(kind) ? today : undefined}
                onChange={(event) => change({ day: event.target.value })}
              />
            </label>
            {kind === "appointment" && (
              <label className={styles.field}>
                <span className={styles.label}>{t("Heure")}</span>
                <input
                  className={styles.input}
                  type="time"
                  value={draft.time}
                  onChange={(event) => change({ time: event.target.value })}
                />
              </label>
            )}
          </div>

          {kind === "weighing" && (
            <label className={styles.field}>
              <span className={styles.label}>{t("Poids")}</span>
              <span className={styles.withUnit}>
                <input
                  className={styles.input}
                  type="text"
                  inputMode="decimal"
                  value={draft.weight}
                      onChange={(event) => change({ weight: event.target.value })}
                />
                <span className={styles.unit}>kg</span>
              </span>
            </label>
          )}

          <label className={styles.field}>
            <span className={styles.label}>{kind === "note" ? t("Ta remarque") : t("Note (facultatif)")}</span>
            <textarea
              className={`${styles.input} ${own.note}`}
              value={draft.note}
              maxLength={2000}
              rows={3}
              onChange={(event) => change({ note: event.target.value })}
            />
          </label>

        </>
      )}

      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}

      {kind !== null && (
        <button type="submit" className={styles.save} disabled={busy}>
          {t("Enregistrer")}
        </button>
      )}

      {onRemove && (
        <button type="button" className={care.remove} onClick={() => void remove()} disabled={busy}>
          {confirmRemove ? t("Confirmer la suppression") : t("Supprimer")}
        </button>
      )}
    </form>
  );
}

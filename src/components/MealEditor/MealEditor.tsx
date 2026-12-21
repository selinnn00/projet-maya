import { useState, type FormEvent } from "react";
import { POUCH_CHOICES, parseGrams, validateMeal } from "../../lib/feeding";
import { formatQuantity, type MealUnit } from "../../lib/meals";
import styles from "./MealEditor.module.css";
import { t } from "../../lib/i18n";

type Props = {
  unit: MealUnit;
  /** The meal to change, or null to add a new one. */
  initial: { time: string; quantity: number } | null;
  /** Saves the meal; returns a French error or null. */
  onSave: (time: string, quantity: number) => Promise<string | null>;
  /** Deletes the meal (only when changing one); returns a French error or null. */
  onDelete?: () => Promise<string | null>;
  /** Called once saved or deleted, to close the panel and reload. */
  onDone: () => void;
};

/** Form of the meal panel: time, quantity (grams or pouch buttons), save and delete. */
export function MealEditor({ unit, initial, onSave, onDelete, onDone }: Props) {
  const [time, setTime] = useState(initial?.time ?? "");
  const [gramsText, setGramsText] = useState(initial && unit === "g" ? String(initial.quantity).replace(".", ",") : "");
  const [pouch, setPouch] = useState<number>(initial && unit === "pouch" ? initial.quantity : POUCH_CHOICES[0]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const quantity = unit === "g" ? parseGrams(gramsText) : pouch;
    const invalid = validateMeal(time, quantity, unit);
    if (invalid) {
      setError(invalid);
      return;
    }
    setBusy(true);
    const failed = await onSave(time, quantity);
    setBusy(false);
    if (failed) setError(failed);
    else onDone();
  }

  async function remove() {
    if (!onDelete) return;
    setBusy(true);
    const failed = await onDelete();
    setBusy(false);
    if (failed) setError(failed);
    else onDone();
  }

  return (
    <form className={styles.form} onSubmit={(event) => void submit(event)} noValidate>
      <label className={styles.field}>
        <span className={styles.label}>{t("Heure")}</span>
        <input
          className={styles.input}
          type="time"
          value={time}
          onChange={(event) => {
            setTime(event.target.value);
            setError(null);
          }}
          required
        />
      </label>

      {unit === "g" ? (
        <label className={styles.field}>
          <span className={styles.label}>{t("Quantité")}</span>
          <span className={styles.withUnit}>
            <input
              className={styles.input}
              type="text"
              inputMode="numeric"
              value={gramsText}
              onChange={(event) => {
                setGramsText(event.target.value);
                setError(null);
              }}
              required
            />
            <span className={styles.unit}>g</span>
          </span>
        </label>
      ) : (
        <fieldset className={styles.field}>
          <legend className={styles.label}>{t("Quantité")}</legend>
          <div className={styles.choices}>
            {POUCH_CHOICES.map((choice) => (
              <button
                key={choice}
                type="button"
                className={choice === pouch ? `${styles.choice} ${styles.selected}` : styles.choice}
                aria-pressed={choice === pouch}
                onClick={() => {
                  setPouch(choice);
                  setError(null);
                }}
              >
                {formatQuantity(choice, "pouch")}
              </button>
            ))}
          </div>
        </fieldset>
      )}

      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}

      <button type="submit" className={styles.save} disabled={busy}>
        {initial ? t("Enregistrer") : t("Ajouter ce repas")}
      </button>

      {onDelete &&
        (confirmingDelete ? (
          <div className={styles.confirm}>
            <p className={styles.confirmText}>{t("Supprimer ce repas pour de bon ?")}</p>
            <div className={styles.confirmButtons}>
              <button type="button" className={styles.cancel} onClick={() => setConfirmingDelete(false)}>
                {t("Annuler")}
              </button>
              <button type="button" className={styles.danger} disabled={busy} onClick={() => void remove()}>
                {t("Supprimer")}
              </button>
            </div>
          </div>
        ) : (
          <button type="button" className={styles.deleteLink} onClick={() => setConfirmingDelete(true)}>
            {t("Supprimer ce repas")}
          </button>
        ))}
    </form>
  );
}

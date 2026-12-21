import { useState, type FormEvent } from "react";
import { parseGrams } from "../../lib/feeding";
import type { MealUnit } from "../../lib/meals";
import { validateCorrection } from "../../lib/stock";
import styles from "../StockForm/StockForm.module.css";
import { t } from "../../lib/i18n";

type Props = {
  unit: MealUnit;
  /** Saves the quantity really left; returns a French error or null. */
  onSave: (quantity: number) => Promise<string | null>;
  /** Called once saved, to close the panel and reload. */
  onDone: () => void;
};

/**
 * "Corriger": the quantity really left in the opened package, once today's portion is
 * out; the computation restarts from it.
 */
export function StockCorrectionForm({ unit, onSave, onDone }: Props) {
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const quantity = parseGrams(text);
    const invalid = validateCorrection(quantity, unit);
    if (invalid) {
      setError(invalid);
      return;
    }
    setBusy(true);
    const failed = await onSave(quantity);
    setBusy(false);
    if (failed) setError(failed);
    else onDone();
  }

  return (
    <form className={styles.form} onSubmit={(event) => void submit(event)} noValidate>
      <label className={styles.field}>
        <span className={styles.label}>{t("Il reste combien ?")}</span>
        <span className={styles.withUnit}>
          <input
            className={styles.input}
            type="text"
            inputMode={unit === "g" ? "numeric" : "decimal"}
            value={text}
            onChange={(event) => {
              setText(event.target.value);
              setError(null);
            }}
          />
          <span className={styles.unit}>{unit === "g" ? "g" : t("sachets")}</span>
        </span>
        <span className={styles.hint}>
          {unit === "g"
            ? t("En grammes, dans le sac entamé. Sans la portion du jour déjà préparée, ni les paquets en réserve.")
            : t("Par quart de sachet : 5,5 pour cinq et demi. Sans la portion du jour déjà préparée, ni les paquets en réserve.")}
        </span>
      </label>

      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}

      <button type="submit" className={styles.save} disabled={busy}>
        {t("Enregistrer")}
      </button>
    </form>
  );
}

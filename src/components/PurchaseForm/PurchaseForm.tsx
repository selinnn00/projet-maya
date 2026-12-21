import { useState, type FormEvent } from "react";
import { parseGrams } from "../../lib/feeding";
import { PACKAGE_SIZE_CHOICES, formatStockQuantity, validatePurchase } from "../../lib/stock";
import type { MealUnit } from "../../lib/meals";
import styles from "../StockForm/StockForm.module.css";
import { t } from "../../lib/i18n";

type Props = {
  unit: MealUnit;
  /** Size of the last package bought: selected by default. */
  packageSize: number;
  /** Saves the purchase; returns a French error or null. */
  onSave: (count: number, size: number) => Promise<string | null>;
  /** Called once saved, to close the panel and reload. */
  onDone: () => void;
};

/** Size typed in "Autre": kilograms for kibble (shoppers think "1,5 kg"), pouches for wet food. */
function toTypedSize(size: number, unit: MealUnit): string {
  return String(unit === "g" ? size / 1000 : size).replace(".", ",");
}

/** "+ Achat": package size and how many. Everything goes in reserve, opened automatically. */
export function PurchaseForm({ unit, packageSize, onSave, onDone }: Props) {
  const choices = PACKAGE_SIZE_CHOICES[unit];
  const [size, setSize] = useState<number | "other">(choices.includes(packageSize) ? packageSize : "other");
  const [otherText, setOtherText] = useState(choices.includes(packageSize) ? "" : toTypedSize(packageSize, unit));
  const [count, setCount] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const typed = parseGrams(otherText);
    // Kilograms typed for kibble, stored in whole grams (0,3 kg = 300 g, not 300.00000000000006).
    const chosenSize = size === "other" ? (unit === "g" ? Math.round(typed * 1000) : typed) : size;
    const invalid = validatePurchase(count, chosenSize, unit);
    if (invalid) {
      setError(invalid);
      return;
    }
    setBusy(true);
    const failed = await onSave(count, chosenSize);
    setBusy(false);
    if (failed) setError(failed);
    else onDone();
  }

  return (
    <form className={styles.form} onSubmit={(event) => void submit(event)} noValidate>
      <fieldset className={styles.field}>
        <legend className={styles.label}>{t("Taille du paquet")}</legend>
        <div className={styles.sizes}>
          {choices.map((choice) => (
            <button
              key={choice}
              type="button"
              className={choice === size ? `${styles.choice} ${styles.selected}` : styles.choice}
              aria-pressed={choice === size}
              onClick={() => {
                setSize(choice);
                setError(null);
              }}
            >
              {formatStockQuantity(choice, unit)}
            </button>
          ))}
          <button
            type="button"
            className={size === "other" ? `${styles.choice} ${styles.selected}` : styles.choice}
            aria-pressed={size === "other"}
            onClick={() => {
              setSize("other");
              setError(null);
            }}
          >
            {t("Autre")}
          </button>
        </div>
        {size === "other" && (
          <span className={styles.withUnit}>
            <input
              className={styles.input}
              type="text"
              inputMode={unit === "g" ? "decimal" : "numeric"}
              aria-label={t("Autre taille de paquet")}
              value={otherText}
              onChange={(event) => {
                setOtherText(event.target.value);
                setError(null);
              }}
            />
            <span className={styles.unit}>{unit === "g" ? "kg" : t("sachets")}</span>
          </span>
        )}
        {size === "other" && (
          <span className={styles.hint}>{unit === "g" ? t("En kilos, par exemple 1,5.") : t("Nombre de sachets, par exemple 1.")}</span>
        )}
      </fieldset>

      <div className={styles.field}>
        <span className={styles.label} id="purchase-count">
          {t("Combien de paquets ?")}
        </span>
        <div className={styles.stepper} role="group" aria-labelledby="purchase-count">
          <button
            type="button"
            className={styles.stepButton}
            onClick={() => setCount((value) => Math.max(1, value - 1))}
            aria-label={t("Un paquet de moins")}
          >
            −
          </button>
          <span className={styles.count} aria-live="polite">
            {count}
          </span>
          <button
            type="button"
            className={styles.stepButton}
            onClick={() => setCount((value) => Math.min(20, value + 1))}
            aria-label={t("Un paquet de plus")}
          >
            +
          </button>
        </div>
      </div>

      <p className={styles.hint}>
        {count > 1
          ? t("Les paquets vont en réserve. Le suivant s'ouvre tout seul quand celui en cours ne suffit plus pour la journée.")
          : t("Le paquet va en réserve. Le suivant s'ouvre tout seul quand celui en cours ne suffit plus pour la journée.")}
      </p>

      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}

      <button type="submit" className={styles.save} disabled={busy}>
        {t("Enregistrer l'achat")}
      </button>
    </form>
  );
}

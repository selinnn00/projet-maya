import { useState } from "react";
import type { MealUnit } from "../../lib/meals";
import { formatStockQuantity, type ReservePackage } from "../../lib/stock";
import formStyles from "../StockForm/StockForm.module.css";
import styles from "./ReserveList.module.css";
import { t } from "../../lib/i18n";

type Props = {
  unit: MealUnit;
  /** Packages in reserve, oldest first. */
  packages: ReservePackage[];
  /** Removes one package; returns a French error or null. */
  onRemove: (id: string) => Promise<string | null>;
};

/** The packages waiting in reserve, each with its size, and a way to take one out. */
export function ReserveList({ unit, packages, onRemove }: Props) {
  const [removing, setRemoving] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function remove(id: string) {
    setRemoving(id);
    setError(null);
    const failed = await onRemove(id);
    setRemoving(null);
    if (failed) setError(failed);
  }

  return (
    <div className={formStyles.form}>
      <ul className={styles.list}>
        {packages.map((pack) => (
          <li key={pack.id} className={styles.item}>
            <span>{formatStockQuantity(pack.size, unit)}</span>
            <button
              type="button"
              className={styles.remove}
              onClick={() => void remove(pack.id)}
              disabled={removing !== null}
            >
              {t("Retirer")}
            </button>
          </li>
        ))}
      </ul>
      <p className={formStyles.hint}>{t("Retire un paquet qui n'est plus dans ta réserve.")}</p>
      {error && (
        <p className={formStyles.error} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

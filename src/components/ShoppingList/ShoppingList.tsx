import { useState, type FormEvent } from "react";
import { SHOPPING_MESSAGES, formatBoughtBy, type ShoppingEntry } from "../../lib/shopping";
import styles from "./ShoppingList.module.css";
import { t } from "../../lib/i18n";

type Props = {
  entries: ShoppingEntry[];
  /** A food in alert was checked: opens "+ Achat" for it. */
  onCheckAuto: (productId: string) => void;
  /** Each action returns a French error or null. */
  onCheck: (id: string) => Promise<string | null>;
  onUncheck: (id: string) => Promise<string | null>;
  onRemove: (id: string) => Promise<string | null>;
  onAdd: (text: string) => Promise<string | null>;
};

function CheckIcon() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
      <path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function CrossIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

/** Hourglass running low (line icon; drawing from Tabler Icons, MIT): the item comes from the stock. */
function HourglassIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="20"
      height="20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M6.5 17h11" />
      <path d="M6 20v-2a6 6 0 1 1 12 0v2a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1z" />
      <path d="M6 4v2a6 6 0 1 0 12 0V4a1 1 0 0 0-1-1H7a1 1 0 0 0-1 1z" />
    </svg>
  );
}

/** "À acheter": foods in alert, free items, and today's purchases crossed out. */
export function ShoppingList({ entries, onCheckAuto, onCheck, onUncheck, onRemove, onAdd }: Props) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(action: () => Promise<string | null>) {
    setBusy(true);
    setError(null);
    const failed = await action();
    setBusy(false);
    if (failed) setError(failed);
    return failed;
  }

  async function add(event: FormEvent) {
    event.preventDefault();
    const failed = await run(() => onAdd(text));
    if (!failed) setText("");
  }

  return (
    <section className={styles.card} aria-labelledby="shopping-title">
      <h2 id="shopping-title" className={styles.title}>
        {t("À acheter")}
      </h2>

      {entries.length === 0 ? (
        <p className={styles.empty}>{SHOPPING_MESSAGES.empty}</p>
      ) : (
        <ul className={styles.list}>
          {entries.map((entry) => {
            if (entry.kind === "auto") {
              return (
                <li key={`auto-${entry.productId}`} className={styles.row}>
                  <button
                    type="button"
                    className={styles.check}
                    onClick={() => onCheckAuto(entry.productId)}
                    disabled={busy}
                    aria-label={t("Acheté : {item}", { item: entry.label })}
                  >
                    <span className={styles.box} />
                  </button>
                  <span className={styles.label}>{entry.label}</span>
                  <span className={styles.fromStock} title={t("Ajouté depuis le stock")}>
                    <HourglassIcon />
                  </span>
                </li>
              );
            }
            if (entry.kind === "item") {
              return (
                <li key={entry.id} className={styles.row}>
                  <button
                    type="button"
                    className={styles.check}
                    onClick={() => void run(() => onCheck(entry.id))}
                    disabled={busy}
                    aria-label={t("Acheté : {item}", { item: entry.label })}
                  >
                    <span className={styles.box} />
                  </button>
                  <span className={styles.label}>{entry.label}</span>
                  <button
                    type="button"
                    className={styles.remove}
                    onClick={() => void run(() => onRemove(entry.id))}
                    disabled={busy}
                    aria-label={t("Supprimer : {item}", { item: entry.label })}
                  >
                    <CrossIcon />
                  </button>
                </li>
              );
            }
            return (
              <li key={entry.id} className={`${styles.row} ${styles.bought}`}>
                <button
                  type="button"
                  className={styles.check}
                  onClick={() => void run(() => onUncheck(entry.id))}
                  // A food's purchase is undone in its card, not here.
                  disabled={busy || !entry.free}
                  aria-label={t("Remettre sur la liste : {item}", { item: entry.label })}
                >
                  <span className={`${styles.box} ${styles.boxChecked}`}>
                    <CheckIcon />
                  </span>
                </button>
                <span className={styles.boughtText}>
                  <span className={styles.label}>{entry.label}</span>
                  <span className={styles.by}>{formatBoughtBy(entry)}</span>
                </span>
              </li>
            );
          })}
        </ul>
      )}

      <form className={styles.add} onSubmit={(event) => void add(event)} noValidate>
        <input
          className={styles.input}
          type="text"
          value={text}
          maxLength={80}
          aria-label={t("Ajouter un article")}
          placeholder={t("Ajouter un article")}
          onChange={(event) => {
            setText(event.target.value);
            setError(null);
          }}
        />
        <button type="submit" className={styles.addButton} disabled={busy}>
          {t("Ajouter")}
        </button>
      </form>

      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
    </section>
  );
}

import { useState } from "react";
import { BackLink } from "../../components/BackLink/BackLink";
import form from "../../components/StockForm/StockForm.module.css";
import { saveLanguage } from "../../lib/auth";
import { LANGUAGES, t, useLanguage } from "../../lib/i18n";
import styles from "./Settings.module.css";

/** Réglages: the app's language, saved on the account (each member chooses their own). */
export function Settings() {
  const language = useLanguage();
  const [error, setError] = useState<string | null>(null);

  async function choose(value: (typeof LANGUAGES)[number]["value"]) {
    setError(null);
    const failed = await saveLanguage(value);
    if (failed) setError(failed);
  }

  return (
    <main className={styles.page}>
      <BackLink to="/more" />
      <h1 className={styles.title}>{t("Réglages")}</h1>

      <section className={styles.card} aria-labelledby="language-title">
        <h2 id="language-title" className={styles.cardTitle}>
          {t("Langue")}
        </h2>
        <div className={styles.languages}>
          {LANGUAGES.map(({ value, label }) => (
            <button
              key={value}
              type="button"
              lang={value}
              className={`${form.choice} ${value === language ? form.selected : ""}`}
              aria-pressed={value === language}
              onClick={() => void choose(value)}
            >
              {label}
            </button>
          ))}
        </div>
        {error && (
          <p className={form.error} role="alert">
            {error}
          </p>
        )}
      </section>
    </main>
  );
}

import { useState, type FormEvent } from "react";
import { Navigate } from "react-router";
import { MayaIllustration } from "../../components/MayaIllustration/MayaIllustration";
import { saveFirstName } from "../../lib/auth";
import { FIRST_NAME_MAX_LENGTH, readFirstName } from "../../lib/firstName";
import { useSession } from "../../lib/useSession";
import styles from "./Welcome.module.css";
import { t } from "../../lib/i18n";

/** Asked once, right after the first login: "Comment tu t'appelles ?". */
export function Welcome() {
  const { session } = useSession();
  const [firstName, setFirstName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // First name known (just saved, or already set): go to the app.
  if (readFirstName(session?.user.user_metadata)) return <Navigate to="/" replace />;

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const message = await saveFirstName(firstName);
    setBusy(false);
    if (message) setError(message);
    // On success the session is updated and the redirect above takes over.
  }

  return (
    <main className={styles.page}>
      <MayaIllustration />
      <form className={styles.card} onSubmit={handleSubmit}>
        <label className={styles.label} htmlFor="firstName">
          {t("Comment tu t'appelles ?")}
        </label>
        <input
          id="firstName"
          className={styles.input}
          type="text"
          autoComplete="given-name"
          autoCapitalize="words"
          maxLength={FIRST_NAME_MAX_LENGTH}
          required
          value={firstName}
          onChange={(event) => setFirstName(event.target.value)}
        />
        {error && <p className={styles.error}>{error}</p>}
        <button className={styles.primaryButton} type="submit" disabled={busy}>
          {busy ? t("Enregistrement…") : t("Continuer")}
        </button>
      </form>
    </main>
  );
}

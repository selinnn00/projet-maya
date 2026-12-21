import { useState, type FormEvent } from "react";
import { Navigate } from "react-router";
import { MayaIllustration } from "../../components/MayaIllustration/MayaIllustration";
import { LOGIN_CODE_LENGTH, sendLoginCode, verifyLoginCode } from "../../lib/auth";
import { useSession } from "../../lib/useSession";
import styles from "./Login.module.css";
import { t } from "../../lib/i18n";

type Step = "email" | "code";

/** Two-step login: email, then the one-time code received by email. */
export function Login() {
  const { session } = useSession();
  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Signed in (after the code, or already): go to the app.
  if (session) return <Navigate to="/" replace />;

  async function requestCode(): Promise<boolean> {
    setBusy(true);
    setError(null);
    setInfo(null);
    const message = await sendLoginCode(email);
    setBusy(false);
    if (message) setError(message);
    return message === null;
  }

  async function handleEmailSubmit(event: FormEvent) {
    event.preventDefault();
    if (await requestCode()) setStep("code");
  }

  async function handleResend() {
    setCode("");
    if (await requestCode()) setInfo(t("Nouveau code envoyé."));
  }

  async function handleCodeSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setInfo(null);
    const message = await verifyLoginCode(email, code);
    setBusy(false);
    if (message) setError(message);
    // On success the session changes and the redirect above takes over.
  }

  function handleChangeEmail() {
    setStep("email");
    setCode("");
    setError(null);
    setInfo(null);
  }

  return (
    <main className={styles.page}>
      <MayaIllustration />
      <h1 className={styles.title}>Maya</h1>

      {step === "email" ? (
        <form className={styles.card} onSubmit={handleEmailSubmit}>
          <label className={styles.label} htmlFor="email">
            {t("Ton adresse e-mail")}
          </label>
          <input
            id="email"
            className={styles.input}
            type="email"
            inputMode="email"
            autoComplete="email"
            autoCapitalize="none"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
          {error && <p className={styles.error}>{error}</p>}
          <button className={styles.primaryButton} type="submit" disabled={busy}>
            {busy ? t("Envoi…") : t("Recevoir mon code")}
          </button>
        </form>
      ) : (
        <form className={styles.card} onSubmit={handleCodeSubmit}>
          <p className={styles.hint}>
            {t("Code envoyé à")} <strong>{email.trim()}</strong>
          </p>
          <label className={styles.label} htmlFor="code">
            {t("Code reçu par e-mail")}
          </label>
          <input
            id="code"
            className={`${styles.input} ${styles.codeInput}`}
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]*"
            maxLength={LOGIN_CODE_LENGTH}
            required
            value={code}
            onChange={(event) => setCode(event.target.value.replace(/\D/g, ""))}
          />
          {error && <p className={styles.error}>{error}</p>}
          {info && <p className={styles.info}>{info}</p>}
          <button
            className={styles.primaryButton}
            type="submit"
            disabled={busy || code.length !== LOGIN_CODE_LENGTH}
          >
            {busy ? t("Vérification…") : t("Se connecter")}
          </button>
          <div className={styles.actions}>
            <button className={styles.linkButton} type="button" onClick={handleResend} disabled={busy}>
              {t("Renvoyer le code")}
            </button>
            <button className={styles.linkButton} type="button" onClick={handleChangeEmail} disabled={busy}>
              {t("Changer d'e-mail")}
            </button>
          </div>
        </form>
      )}
    </main>
  );
}

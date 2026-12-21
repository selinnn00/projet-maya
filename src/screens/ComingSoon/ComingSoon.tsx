import { BackLink } from "../../components/BackLink/BackLink";
import { MayaIllustration } from "../../components/MayaIllustration/MayaIllustration";
import styles from "./ComingSoon.module.css";
import { t, type TextKey } from "../../lib/i18n";

type Props = {
  title: TextKey;
  /** Shows a "Retour" link to this path (screens outside the tab bar). */
  backTo?: string;
};

/** Placeholder for screens not built yet: Maya + "Bientôt disponible". */
export function ComingSoon({ title, backTo }: Props) {
  return (
    <main className={styles.page}>
      {backTo && <BackLink to={backTo} />}
      <div className={styles.content}>
        <MayaIllustration />
        <h1 className={styles.title}>{t(title)}</h1>
        <p className={styles.text}>{t("Bientôt disponible")}</p>
      </div>
    </main>
  );
}

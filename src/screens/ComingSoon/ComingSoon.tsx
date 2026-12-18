import { BackLink } from "../../components/BackLink/BackLink";
import { MayaIllustration } from "../../components/MayaIllustration/MayaIllustration";
import styles from "./ComingSoon.module.css";

type Props = {
  title: string;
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
        <h1 className={styles.title}>{title}</h1>
        <p className={styles.text}>Bientôt disponible</p>
      </div>
    </main>
  );
}

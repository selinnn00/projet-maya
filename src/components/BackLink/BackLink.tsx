import { Link } from "react-router";
import styles from "./BackLink.module.css";
import { t } from "../../lib/i18n";

type Props = {
  /** Where "Retour" leads, e.g. "/" or "/more". */
  to: string;
};

/** "‹ Retour" in a small rounded frame, for screens without the bottom tab bar. */
export function BackLink({ to }: Props) {
  return (
    <Link className={styles.back} to={to} viewTransition>
      ‹ {t("Retour")}
    </Link>
  );
}

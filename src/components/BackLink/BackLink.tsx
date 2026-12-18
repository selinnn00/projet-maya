import { Link } from "react-router";
import styles from "./BackLink.module.css";

type Props = {
  /** Where "Retour" leads, e.g. "/" or "/more". */
  to: string;
};

/** "‹ Retour" in a small rounded frame, for screens without the bottom tab bar. */
export function BackLink({ to }: Props) {
  return (
    <Link className={styles.back} to={to} viewTransition>
      ‹ Retour
    </Link>
  );
}

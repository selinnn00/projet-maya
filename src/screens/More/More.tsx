import { Link } from "react-router";
import { signOut } from "../../lib/auth";
import { useMyCat } from "../../lib/useMyCat";
import { useSession } from "../../lib/useSession";
import styles from "./More.module.css";

/** "Plus" tab: Alimentation, Réglages, Membres (admin only), then sign out. */
export function More() {
  const { session } = useSession();
  const myCat = useMyCat();
  const isAdmin = myCat.status === "ready" && myCat.cat?.owner_id === session?.user.id;

  return (
    <main className={styles.page}>
      <h1 className={styles.title}>Plus</h1>

      <nav className={styles.card}>
        <Link className={styles.row} viewTransition to="/feeding">
          Alimentation <span className={styles.chevron}>›</span>
        </Link>
        <Link className={styles.row} viewTransition to="/settings">
          Réglages <span className={styles.chevron}>›</span>
        </Link>
        {isAdmin && (
          <Link className={styles.row} viewTransition to="/members">
            Membres <span className={styles.chevron}>›</span>
          </Link>
        )}
      </nav>

      <button className={styles.signOutButton} type="button" onClick={() => void signOut()}>
        Se déconnecter
      </button>
    </main>
  );
}

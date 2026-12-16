import { MayaIllustration } from "../../components/MayaIllustration/MayaIllustration";
import { signOut } from "../../lib/auth";
import { useSession } from "../../lib/useSession";
import styles from "./Home.module.css";

/** Temporary home screen until the real dashboard (needs the database tables). */
export function Home() {
  const { session } = useSession();

  return (
    <main className={styles.page}>
      <MayaIllustration />
      <h1 className={styles.title}>Bonjour !</h1>
      <p className={styles.account}>Compte : {session?.user.email}</p>
      <button className={styles.signOutButton} type="button" onClick={() => void signOut()}>
        Se déconnecter
      </button>
    </main>
  );
}

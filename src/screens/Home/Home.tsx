import { MayaIllustration } from "../../components/MayaIllustration/MayaIllustration";
import { signOut } from "../../lib/auth";
import { readFirstName } from "../../lib/firstName";
import { formatGreeting } from "../../lib/greeting";
import { useNow } from "../../lib/useNow";
import { useSession } from "../../lib/useSession";
import styles from "./Home.module.css";

/** Temporary home screen until the real dashboard (needs the database tables). */
export function Home() {
  const { session } = useSession();
  const now = useNow();
  const firstName = readFirstName(session?.user.user_metadata);

  return (
    <main className={styles.page}>
      <MayaIllustration />
      <h1 className={styles.title}>{formatGreeting(now, firstName)}</h1>
      <button className={styles.signOutButton} type="button" onClick={() => void signOut()}>
        Se déconnecter
      </button>
    </main>
  );
}

import { Outlet } from "react-router";
import { BottomNav } from "../BottomNav/BottomNav";
import styles from "./AppLayout.module.css";

/** Frame of the tab screens: the current screen above the bottom tab bar. */
export function AppLayout() {
  return (
    <div className={styles.layout}>
      <Outlet />
      <BottomNav />
    </div>
  );
}

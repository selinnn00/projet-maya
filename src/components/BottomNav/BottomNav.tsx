import type { ReactNode } from "react";
import { NavLink } from "react-router";
import styles from "./BottomNav.module.css";
import { t, type TextKey } from "../../lib/i18n";

type Tab = { to: string; label: TextKey; icon: ReactNode };

// Simple line icons (24×24, stroke = current text color), no icon library.
const TABS: readonly Tab[] = [
  {
    to: "/",
    label: "Accueil",
    icon: <path d="M3 11.5 12 4l9 7.5M5.5 9.5V20h13V9.5" />,
  },
  {
    to: "/agenda",
    label: "Agenda",
    icon: (
      <>
        <rect x="3.5" y="5" width="17" height="15" rx="2.5" />
        <path d="M3.5 10h17M8 3v4M16 3v4" />
      </>
    ),
  },
  {
    to: "/stock",
    label: "Stocks",
    icon: <path d="M4 8.5 12 4l8 4.5v7L12 20l-8-4.5zM4 8.5 12 13l8-4.5M12 13v7" />,
  },
  {
    to: "/health",
    label: "Santé",
    icon: <path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.4 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10Z" />,
  },
  {
    to: "/more",
    label: "Plus",
    icon: (
      <>
        <circle cx="5.5" cy="12" r="1.4" />
        <circle cx="12" cy="12" r="1.4" />
        <circle cx="18.5" cy="12" r="1.4" />
      </>
    ),
  },
];

/** Bottom tab bar: Accueil, Agenda, Stocks, Santé, Plus. */
export function BottomNav() {
  return (
    <nav className={styles.nav} aria-label={t("Navigation principale")}>
      {TABS.map((tab) => (
        <NavLink
          key={tab.to}
          to={tab.to}
          end={tab.to === "/"}
          viewTransition
          className={({ isActive }) => (isActive ? `${styles.tab} ${styles.active}` : styles.tab)}
        >
          <svg
            className={styles.icon}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            {tab.icon}
          </svg>
          <span>{t(tab.label)}</span>
        </NavLink>
      ))}
    </nav>
  );
}

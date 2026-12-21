import { useEffect, useId, useRef, type ReactNode } from "react";
import styles from "./BottomSheet.module.css";
import { t } from "../../lib/i18n";

type Props = {
  open: boolean;
  title: string;
  /** Called when the sheet asks to close: "Fermer", Escape, or a tap outside. */
  onClose: () => void;
  children: ReactNode;
};

/**
 * Panel that slides up from the bottom of the screen, above a dimmed page.
 * Built on <dialog>: the browser keeps focus inside and closes it with Escape.
 */
export function BottomSheet({ open, title, onClose, children }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      className={styles.sheet}
      aria-labelledby={titleId}
      onClose={onClose}
      // A tap on the dimmed area outside the panel lands on the dialog itself.
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      {open && (
        <div className={styles.panel}>
          <div className={styles.header}>
            <h2 id={titleId} className={styles.title}>
              {title}
            </h2>
            <button type="button" className={styles.close} onClick={onClose} aria-label={t("Fermer")}>
              ×
            </button>
          </div>
          {children}
        </div>
      )}
    </dialog>
  );
}

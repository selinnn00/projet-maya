import { useRef, useState, type PointerEvent } from "react";
import { clampOffset, isSlideComplete, slideProgress } from "../../lib/slide";
import styles from "./SlideToCall.module.css";

type Props = {
  /** "tel:+32…": opened once the knob reaches the end of the track. */
  href: string;
  /** Text shown in the track, e.g. "Glisser pour appeler". */
  label: string;
  /** Read by VoiceOver, e.g. "Appeler Dr Mélanie Palm". */
  accessibleLabel: string;
};

/** Phone handset (line icon). */
function PhoneIcon() {
  return (
    <svg
      className={styles.icon}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M5 4h4l2 5l-2.5 1.5a11 11 0 0 0 5 5l1.5-2.5l5 2v4a2 2 0 0 1-2 2a16 16 0 0 1-15-15a2 2 0 0 1 2-2" />
    </svg>
  );
}

/**
 * "Glisser pour appeler": drag the knob to the end of the track to call, so a
 * stray tap never starts a call. With a keyboard or VoiceOver, activating the
 * knob calls directly (iOS still asks to confirm a tel: link).
 */
export function SlideToCall({ href, label, accessibleLabel }: Props) {
  const trackRef = useRef<HTMLDivElement>(null);
  const knobRef = useRef<HTMLButtonElement>(null);
  /** Pointer x minus the offset when the drag started; null when not dragging. */
  const dragStart = useRef<number | null>(null);
  const [offset, setOffset] = useState(0);
  /** Track length available to the knob, measured when a drag starts. */
  const [max, setMax] = useState(0);
  const [dragging, setDragging] = useState(false);

  /** How far the knob can travel, in pixels. */
  function maxOffset(): number {
    const track = trackRef.current;
    const knob = knobRef.current;
    if (!track || !knob) return 0;
    return track.clientWidth - knob.offsetWidth - 2 * knob.offsetLeft;
  }

  function call() {
    window.location.href = href;
  }

  function onPointerDown(event: PointerEvent<HTMLButtonElement>) {
    event.currentTarget.setPointerCapture(event.pointerId);
    dragStart.current = event.clientX - offset;
    setMax(maxOffset());
    setDragging(true);
  }

  function onPointerMove(event: PointerEvent<HTMLButtonElement>) {
    if (dragStart.current === null) return;
    setOffset(clampOffset(event.clientX - dragStart.current, max));
  }

  function onPointerEnd() {
    if (dragStart.current === null) return;
    dragStart.current = null;
    setDragging(false);
    if (isSlideComplete(offset, max)) call();
    setOffset(0);
  }

  const progress = slideProgress(offset, max);

  return (
    <div className={styles.track} ref={trackRef}>
      <span className={styles.label} style={{ opacity: 1 - progress }} aria-hidden="true">
        {label} ›
      </span>
      <button
        ref={knobRef}
        type="button"
        className={dragging ? `${styles.knob} ${styles.dragging}` : styles.knob}
        style={{ transform: `translateX(${offset}px)` }}
        aria-label={accessibleLabel}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        // Keyboard and VoiceOver activation send a click with detail 0; a finger tap does not call.
        onClick={(event) => {
          if (event.detail === 0) call();
        }}
      >
        <PhoneIcon />
      </button>
    </div>
  );
}

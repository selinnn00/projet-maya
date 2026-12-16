// "Glisser pour appeler": how far the knob is dragged, and when that counts as done.

/** Share of the track the knob must cover to trigger the action. */
export const SLIDE_THRESHOLD = 0.9;

/** Keeps a drag offset inside the track: 0 to `max` pixels. */
export function clampOffset(offset: number, max: number): number {
  return Math.min(Math.max(offset, 0), Math.max(max, 0));
}

/** Progress from 0 (start) to 1 (end of the track). */
export function slideProgress(offset: number, max: number): number {
  return max > 0 ? clampOffset(offset, max) / max : 0;
}

/** True once the knob is dragged far enough to trigger the action. */
export function isSlideComplete(offset: number, max: number): boolean {
  return max > 0 && slideProgress(offset, max) >= SLIDE_THRESHOLD;
}

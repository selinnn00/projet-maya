import { useState } from "react";
import type { WeightPoint } from "../../lib/careHistory";
import { daysBetween } from "../../lib/dateTime";
import { formatWeight } from "../../lib/emergency";
import { formatCareDate } from "../../lib/health";
import { formatDate, t } from "../../lib/i18n";
import styles from "./WeightChart.module.css";

type Props = {
  /** At least 2 weighings, oldest first. */
  points: WeightPoint[];
  today: string;
};

const WIDTH = 320;
const HEIGHT = 150;
const LEFT = 44;
const RIGHT = 12;
const TOP = 14;
const BOTTOM = 26;
/** Below this range the line would look like big changes: the scale is widened. */
const MIN_RANGE_KG = 0.4;

function dayDate(day: string): Date {
  const [year, month, date] = day.split("-").map(Number);
  return new Date(year, month - 1, date);
}

/** Weight curve: one line over the period, a tap on a point shows its weight and date. */
export function WeightChart({ points, today }: Props) {
  const [picked, setPicked] = useState<number | null>(null);
  const selected = points[picked ?? points.length - 1] ?? points[points.length - 1];

  const first = points[0].day;
  const span = Math.max(1, daysBetween(first, points[points.length - 1].day));
  const kgs = points.map((point) => point.kg);
  let low = Math.min(...kgs);
  let high = Math.max(...kgs);
  if (high - low < MIN_RANGE_KG) {
    const middle = (low + high) / 2;
    low = middle - MIN_RANGE_KG / 2;
    high = middle + MIN_RANGE_KG / 2;
  }

  const x = (day: string) => LEFT + (daysBetween(first, day) / span) * (WIDTH - LEFT - RIGHT);
  const y = (kg: number) => TOP + ((high - kg) / (high - low)) * (HEIGHT - TOP - BOTTOM);
  const line = points.map((point) => `${x(point.day).toFixed(1)},${y(point.kg).toFixed(1)}`).join(" ");
  const month = (day: string) => formatDate(dayDate(day), { month: "short" });

  return (
    <figure className={styles.chart}>
      {/* The last weighing is already shown above the curve: only a tapped one is written. */}
      <figcaption className={styles.reading} aria-live="polite">
        {picked !== null && (
          <>
            <strong>{formatWeight(selected.kg)}</strong> · {formatCareDate(selected.day, today)}
          </>
        )}
      </figcaption>
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className={styles.svg} role="img" aria-label={t("Courbe du poids")}>
        {[high, low].map((kg) => (
          <g key={kg}>
            <line className={styles.grid} x1={LEFT} x2={WIDTH - RIGHT} y1={y(kg)} y2={y(kg)} />
            <text className={styles.axis} x={LEFT - 6} y={y(kg)} textAnchor="end" dominantBaseline="middle">
              {formatWeight(Math.round(kg * 10) / 10)}
            </text>
          </g>
        ))}
        <text className={styles.axis} x={LEFT} y={HEIGHT - 6} textAnchor="start">
          {month(first)}
        </text>
        <text className={styles.axis} x={WIDTH - RIGHT} y={HEIGHT - 6} textAnchor="end">
          {month(points[points.length - 1].day)}
        </text>
        <polyline className={styles.line} points={line} />
        {points.map((point, index) => (
          <g key={point.day + index}>
            <circle
              className={point === selected ? styles.selectedDot : styles.dot}
              cx={x(point.day)}
              cy={y(point.kg)}
              r={point === selected ? 5 : 4}
            />
            {/* A bigger invisible circle, easy to tap. */}
            <circle
              className={styles.hit}
              cx={x(point.day)}
              cy={y(point.kg)}
              r={14}
              onClick={() => setPicked(index)}
            />
          </g>
        ))}
      </svg>
    </figure>
  );
}

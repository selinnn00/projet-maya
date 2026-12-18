import { useCallback, useEffect, useState } from "react";
import { BottomSheet } from "../../components/BottomSheet/BottomSheet";
import { PurchaseForm } from "../../components/PurchaseForm/PurchaseForm";
import { StockCorrectionForm } from "../../components/StockCorrectionForm/StockCorrectionForm";
import { CAT_MESSAGES } from "../../lib/cat";
import { formatDailyTotal } from "../../lib/feeding";
import {
  STOCK_MESSAGES,
  correctStock,
  fetchFoodStocks,
  formatDaysLeft,
  formatEndDate,
  formatReserve,
  formatStockQuantity,
  levelLabel,
  recordPurchase,
  stockProgress,
  type FoodStock,
} from "../../lib/stock";
import { useMyCat } from "../../lib/useMyCat";
import styles from "./Stock.module.css";

type LoadState = { status: "loading" } | { status: "error" } | { status: "ready"; foods: FoodStock[] };

/** Which panel is open, and for which food. */
type Panel = { kind: "purchase" | "correction"; food: FoodStock } | null;

/** Stocks: what is left of each food, computed from purchases, corrections and meals. */
export function Stock() {
  const myCat = useMyCat();
  const catId = myCat.status === "ready" ? myCat.cat?.id : undefined;
  const [state, setState] = useState<LoadState>({ status: "loading" });
  const [version, setVersion] = useState(0);
  const [panel, setPanel] = useState<Panel>(null);
  const reload = useCallback(() => setVersion((value) => value + 1), []);

  useEffect(() => {
    if (!catId) return;
    let cancelled = false;
    fetchFoodStocks(catId, new Date())
      .then((foods) => {
        if (!cancelled) setState({ status: "ready", foods });
      })
      .catch(() => {
        if (!cancelled) setState((previous) => (previous.status === "ready" ? previous : { status: "error" }));
      });
    return () => {
      cancelled = true;
    };
  }, [catId, version]);

  function done() {
    setPanel(null);
    reload();
  }

  return (
    <main className={styles.page}>
      <h1 className={styles.title}>Stocks</h1>

      {myCat.status === "error" && <p className={styles.error}>{CAT_MESSAGES.loadFailed}</p>}
      {myCat.status === "ready" && !myCat.cat && <p className={styles.muted}>{CAT_MESSAGES.noAccess}</p>}
      {catId && state.status === "loading" && <p className={styles.muted}>Chargement…</p>}
      {state.status === "error" && (
        <p className={styles.error} role="alert">
          {STOCK_MESSAGES.loadFailed}
        </p>
      )}
      {state.status === "ready" && state.foods.length === 0 && <p className={styles.muted}>{STOCK_MESSAGES.noFood}</p>}

      {state.status === "ready" &&
        state.foods.map((food) => (
          <FoodCard
            key={food.productId}
            food={food}
            onPurchase={() => setPanel({ kind: "purchase", food })}
            onCorrect={() => setPanel({ kind: "correction", food })}
          />
        ))}

      <BottomSheet
        open={panel !== null}
        title={panel ? `${panel.kind === "purchase" ? "Achat" : "Corriger"} · ${panel.food.label}` : ""}
        onClose={() => setPanel(null)}
      >
        {panel?.kind === "purchase" && (
          <PurchaseForm
            unit={panel.food.unit}
            packageSize={panel.food.packageSize}
            onSave={(count, size) => recordPurchase(panel.food.productId, size, count, new Date())}
            onDone={done}
          />
        )}
        {panel?.kind === "correction" && (
          <StockCorrectionForm
            unit={panel.food.unit}
            onSave={(quantity) => correctStock(panel.food.productId, quantity, new Date())}
            onDone={done}
          />
        )}
      </BottomSheet>
    </main>
  );
}

type CardProps = {
  food: FoodStock;
  onPurchase: () => void;
  onCorrect: () => void;
};

/** How long the open package lasts: "5 jours · jusqu'au 23 décembre", or why there is no count. */
function daysText(food: FoodStock): string {
  const { status } = food;
  if (!status.known) return "";
  if (status.daysLeft === null) return "Plus au menu pour l'instant";
  if (status.shortToday) return "Pas assez pour aujourd'hui";
  if (!status.openDaysLeft) return food.reserveCount > 0 ? "Nouveau paquet demain" : "Plus rien pour demain";
  return `${formatDaysLeft(status.openDaysLeft)} · ${formatEndDate(status.openEndDate ?? "")}`;
}

/** "4 paquets en réserve · jusqu'au 4 avril": how long everything lasts, reserve included. */
function reserveText(food: FoodStock): string {
  const { status } = food;
  const until = status.known && status.endDate ? ` · ${formatEndDate(status.endDate)}` : "";
  return `${formatReserve(food.reserveCount)}${until}`;
}

function FoodCard({ food, onPurchase, onCorrect }: CardProps) {
  const { status } = food;
  const level = status.known ? status.level : "ok";
  const alert = status.known ? levelLabel(status.level) : null;
  const progress = status.known ? stockProgress(status.remaining, food.currentPackageSize) : 0;

  return (
    <section className={`${styles.card} ${styles[level]}`} aria-label={food.label}>
      <header className={styles.cardHeader}>
        <div>
          <h2 className={styles.cardTitle}>{food.label}</h2>
          {food.productName !== food.label && <p className={styles.product}>{food.productName}</p>}
        </div>
        {alert && <span className={styles.badge}>{alert}</span>}
      </header>

      {status.known ? (
        <>
          <p className={styles.remaining}>
            Il reste ≈ <strong>{formatStockQuantity(status.remaining, food.unit)}</strong>
          </p>
          <p className={styles.days}>{daysText(food)}</p>
          <div
            className={styles.bar}
            role="meter"
            aria-label="Niveau du paquet en cours"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(progress * 100)}
          >
            <span className={styles.fill} style={{ width: `${progress * 100}%` }} />
          </div>
        </>
      ) : (
        <p className={styles.muted}>{STOCK_MESSAGES.unknown}</p>
      )}

      <p className={styles.detail}>Consommation : {formatDailyTotal(food.dailyConsumption, food.unit)}</p>
      {food.reserveCount > 0 && <p className={styles.reserve}>{reserveText(food)}</p>}

      <div className={styles.actions}>
        <button type="button" className={styles.primary} onClick={onPurchase}>
          + Achat
        </button>
        <button type="button" className={styles.secondary} onClick={onCorrect}>
          {status.known ? "Corriger" : "Indiquer ce qu'il reste"}
        </button>
      </div>
    </section>
  );
}

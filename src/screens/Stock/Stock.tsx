import { useCallback, useEffect, useState } from "react";
import { BottomSheet } from "../../components/BottomSheet/BottomSheet";
import { PurchaseForm } from "../../components/PurchaseForm/PurchaseForm";
import { ReserveList } from "../../components/ReserveList/ReserveList";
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
  removeReservePackage,
  stockProgress,
  type FoodStock,
} from "../../lib/stock";
import { useMyCat } from "../../lib/useMyCat";
import styles from "./Stock.module.css";

type LoadState = { status: "loading" } | { status: "error" } | { status: "ready"; foods: FoodStock[] };

/** Which panel is open, and for which food (looked up again after each reload). */
type Panel = { kind: "purchase" | "correction" | "reserve"; productId: string } | null;

const PANEL_TITLES = { purchase: "Achat", correction: "Corriger", reserve: "Réserve" } as const;

/** Stocks: what is left of each food, computed from purchases, corrections and meals. */
export function Stock() {
  const myCat = useMyCat();
  const catId = myCat.status === "ready" ? myCat.cat?.id : undefined;
  const [state, setState] = useState<LoadState>({ status: "loading" });
  const [version, setVersion] = useState(0);
  const [panel, setPanel] = useState<Panel>(null);
  const reload = useCallback(() => setVersion((value) => value + 1), []);
  const food = state.status === "ready" && panel ? state.foods.find((f) => f.productId === panel.productId) : undefined;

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
        state.foods.map((item) => (
          <FoodCard
            key={item.productId}
            food={item}
            onPurchase={() => setPanel({ kind: "purchase", productId: item.productId })}
            onCorrect={() => setPanel({ kind: "correction", productId: item.productId })}
            onEditReserve={() => setPanel({ kind: "reserve", productId: item.productId })}
          />
        ))}

      <BottomSheet
        open={panel !== null && food !== undefined}
        title={panel && food ? `${PANEL_TITLES[panel.kind]} · ${food.label}` : ""}
        onClose={() => setPanel(null)}
      >
        {food && panel?.kind === "purchase" && (
          <PurchaseForm
            unit={food.unit}
            packageSize={food.packageSize}
            onSave={(count, size) => recordPurchase(food.productId, size, count, new Date())}
            onDone={done}
          />
        )}
        {food && panel?.kind === "reserve" && (
          <ReserveList
            unit={food.unit}
            packages={food.reservePackages}
            onRemove={async (id) => {
              const failed = await removeReservePackage(id);
              if (failed) return failed;
              // The panel closes once its last package is taken out.
              if (food.reservePackages.length === 1) setPanel(null);
              reload();
              return null;
            }}
          />
        )}
        {food && panel?.kind === "correction" && (
          <StockCorrectionForm
            unit={food.unit}
            onSave={(quantity) => correctStock(food.productId, quantity, new Date())}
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
  onEditReserve: () => void;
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

/** "Jusqu'au 4 avril" under the reserve: how long everything lasts, reserve included. */
function reserveUntil(food: FoodStock): string | null {
  const { status } = food;
  if (!status.known || !status.endDate) return null;
  const text = formatEndDate(status.endDate);
  // On a line of its own, so it starts with a capital.
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function FoodCard({ food, onPurchase, onCorrect, onEditReserve }: CardProps) {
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
      {food.reserveCount > 0 && (
      <div className={styles.reserve}>
        <span className={styles.twoLines}>
          <span>{formatReserve(food.reserveCount)}</span>
          {reserveUntil(food) && <span className={styles.subline}>{reserveUntil(food)}</span>}
        </span>
        <button type="button" className={styles.iconButton} onClick={onEditReserve} aria-label="Modifier la réserve">
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
            <path
              d="M4 20h4L18.5 9.5a2.1 2.1 0 0 0-4-4L4 16v4zM13.5 6.5l4 4"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
      </div>
      )}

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

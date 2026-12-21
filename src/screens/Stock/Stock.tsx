import { useState } from "react";
import { BottomSheet } from "../../components/BottomSheet/BottomSheet";
import { PurchaseForm } from "../../components/PurchaseForm/PurchaseForm";
import { ReserveList } from "../../components/ReserveList/ReserveList";
import { ShoppingList } from "../../components/ShoppingList/ShoppingList";
import { StockCorrectionForm } from "../../components/StockCorrectionForm/StockCorrectionForm";
import { CAT_MESSAGES } from "../../lib/cat";
import { formatDailyTotal } from "../../lib/feeding";
import {
  addShoppingItem,
  checkShoppingItem,
  recordAutoBought,
  removeShoppingItem,
  uncheckShoppingItem,
} from "../../lib/shopping";
import {
  STOCK_MESSAGES,
  correctStock,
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
import { useNow } from "../../lib/useNow";
import { useSession } from "../../lib/useSession";
import { useShopping } from "../../lib/useShopping";
import styles from "./Stock.module.css";
import { t, type TextKey } from "../../lib/i18n";

/**
 * Which panel is open, and for which food (looked up again after each reload).
 * fromList: the purchase was started by checking the food on the shopping list.
 */
type Panel = { kind: "purchase" | "correction" | "reserve"; productId: string; fromList?: boolean } | null;

const PANEL_TITLES = { purchase: "Achat", correction: "Corriger", reserve: "Réserve" } as const satisfies Record<string, TextKey>;

/** Stocks: the shared shopping list, then what is left of each food. */
export function Stock() {
  const { session } = useSession();
  const myUserId = session?.user.id;
  const now = useNow();
  const myCat = useMyCat();
  const catId = myCat.status === "ready" ? myCat.cat?.id : undefined;
  const { state, reload } = useShopping(catId, myUserId, now);
  const [panel, setPanel] = useState<Panel>(null);
  const food = state.status === "ready" && panel ? state.foods.find((f) => f.productId === panel.productId) : undefined;

  function done() {
    setPanel(null);
    reload();
  }

  /** Runs a list action, then reloads; returns its French error or null. */
  async function listAction(action: () => Promise<string | null>): Promise<string | null> {
    const failed = await action();
    if (!failed) reload();
    return failed;
  }

  async function savePurchase(item: FoodStock, count: number, size: number): Promise<string | null> {
    const failed = await recordPurchase(item.productId, size, count, new Date());
    if (!failed && panel?.fromList && catId && myUserId) {
      // Crossed out on the list until midnight, with who bought it.
      await recordAutoBought(catId, item.productId, item.label, myUserId, new Date());
    }
    return failed;
  }

  return (
    <main className={styles.page}>
      <h1 className={styles.title}>{t("Stocks")}</h1>

      {myCat.status === "error" && <p className={styles.error}>{CAT_MESSAGES.loadFailed}</p>}
      {myCat.status === "ready" && !myCat.cat && <p className={styles.muted}>{CAT_MESSAGES.noAccess}</p>}
      {catId && state.status === "loading" && <p className={styles.muted}>{t("Chargement…")}</p>}
      {state.status === "error" && (
        <p className={styles.error} role="alert">
          {STOCK_MESSAGES.loadFailed}
        </p>
      )}
      {state.status === "ready" && catId && myUserId && (
        <ShoppingList
          entries={state.entries}
          onCheckAuto={(productId) => setPanel({ kind: "purchase", productId, fromList: true })}
          onCheck={(id) => listAction(() => checkShoppingItem(id, myUserId, new Date()))}
          onUncheck={(id) => listAction(() => uncheckShoppingItem(id))}
          onRemove={(id) => listAction(() => removeShoppingItem(id))}
          onAdd={(text) => listAction(() => addShoppingItem(catId, text))}
        />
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
        title={panel && food ? `${t(PANEL_TITLES[panel.kind])} · ${food.label}` : ""}
        onClose={() => setPanel(null)}
      >
        {food && panel?.kind === "purchase" && (
          <PurchaseForm
            unit={food.unit}
            packageSize={food.packageSize}
            onSave={(count, size) => savePurchase(food, count, size)}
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

/** How long the open package lasts, on two lines: "5 jours" / "jusqu'au 23 décembre". */
function daysLines(food: FoodStock): { main: string; sub: string | null } {
  const { status } = food;
  if (!status.known || status.daysLeft === null) return { main: t("Plus au menu"), sub: null };
  if (status.shortToday) return { main: t("Pas assez"), sub: t("pour aujourd'hui") };
  if (!status.openDaysLeft) {
    return food.reserveCount > 0
      ? { main: t("Nouveau paquet"), sub: t("demain") }
      : { main: t("Plus rien"), sub: t("pour demain") };
  }
  return { main: formatDaysLeft(status.openDaysLeft), sub: formatEndDate(status.openEndDate ?? "") };
}

/** "Avec la réserve : jusqu'au 4 avril": how long everything lasts, apart from the open package's date. */
function reserveUntil(food: FoodStock): string | null {
  const { status } = food;
  if (!status.known || !status.endDate) return null;
  return t("Avec la réserve : {until}", { until: formatEndDate(status.endDate) });
}

/** "5 ½ sachets" → ["5 ½", "sachets"], so the unit can be smaller than the number. */
function splitUnit(quantity: string): [string, string] {
  const match = /^(.*)[ \u00a0](\S+)$/.exec(quantity);
  return match ? [match[1], match[2]] : [quantity, ""];
}

function PencilIcon() {
  return (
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
  );
}

/** One food: the quantity left in big, the days it lasts, the reserve. */
function FoodCard({ food, onPurchase, onCorrect, onEditReserve }: CardProps) {
  const { status } = food;
  const level = status.known ? status.level : "ok";
  const alert = status.known ? levelLabel(status.level) : null;
  const progress = status.known ? stockProgress(status.remaining, food.currentPackageSize) : 0;
  const days = daysLines(food);
  const until = reserveUntil(food);
  const [amount, unit] = status.known ? splitUnit(formatStockQuantity(status.remaining, food.unit)) : ["", ""];

  return (
    <section className={`${styles.card} ${styles[level]}`} aria-label={food.label}>
      {alert && <p className={styles.banner}>{alert}</p>}
      <h2 className={styles.cardTitle}>{food.label}</h2>
      <p className={styles.product}>
        {[
          food.productName !== food.label ? food.productName : null,
          formatDailyTotal(food.dailyConsumption, food.unit),
        ]
          .filter(Boolean)
          .join(" · ")}
      </p>

      {status.known ? (
        <>
          <div className={styles.amountRow}>
            <p className={styles.amount}>
              <span className={styles.amountLabel}>{t("Il reste ≈")}</span>
              <span className={styles.amountValue}>
                {amount}
                {unit && <span className={styles.amountUnit}> {unit}</span>}
              </span>
            </p>
            <p className={styles.days}>
              <span className={styles.daysMain}>{days.main}</span>
              {days.sub && <span className={styles.daysSub}>{days.sub}</span>}
            </p>
          </div>
          <div
            className={styles.bar}
            role="meter"
            aria-label={t("Niveau du paquet en cours")}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(progress * 100)}
          >
            <span className={styles.fill} style={{ width: `${progress * 100}%` }} />
          </div>
        </>
      ) : (
        <p className={styles.unknown}>{STOCK_MESSAGES.unknown}</p>
      )}

      {food.reserveCount > 0 && (
        <div className={styles.reserve}>
          <p className={styles.reserveText}>
            <span>+ {formatReserve(food.reserveCount)}</span>
            {until && <span className={styles.reserveUntil}>{until}</span>}
          </p>
          <button type="button" className={styles.iconButton} onClick={onEditReserve} aria-label={t("Modifier la réserve")}>
            <PencilIcon />
          </button>
        </div>
      )}

      <div className={styles.actions}>
        <button type="button" className={styles.primary} onClick={onPurchase}>
          + {t("Achat")}
        </button>
        <button type="button" className={styles.secondary} onClick={onCorrect}>
          {status.known ? t("Corriger") : t("Indiquer ce qu'il reste")}
        </button>
      </div>
    </section>
  );
}

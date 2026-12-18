import { describe, expect, it } from "vitest";
import {
  SHOPPING_MESSAGES,
  buildShoppingList,
  countToBuy,
  formatBoughtBy,
  toBuyWords,
  outOfStockLabel,
  validateShoppingLabel,
  type ShoppingRow,
} from "../../src/lib/shopping";
import type { FoodStock, StockLevel } from "../../src/lib/stock";

const NOW = new Date(2026, 11, 18, 15, 0);

function food(productId: string, level: StockLevel | null, unit: "g" | "pouch" = "g"): FoodStock {
  return {
    productId,
    label: unit === "g" ? "Croquettes" : "Pâtée",
    productName: "Royal Canin",
    unit,
    packageSize: unit === "g" ? 2000 : 12,
    currentPackageSize: unit === "g" ? 2000 : 12,
    dailyConsumption: unit === "g" ? 40 : 0.5,
    status:
      level === null
        ? { known: false }
        : {
            known: true,
            remaining: 200,
            daysLeft: 5,
            endDate: "2026-12-23",
            openDaysLeft: 5,
            openEndDate: "2026-12-23",
            level,
            shortToday: false,
          },
    reserveCount: 0,
    reservePackages: [],
  };
}

function row(partial: Partial<ShoppingRow> & Pick<ShoppingRow, "id" | "label">): ShoppingRow {
  return {
    productId: null,
    purchased: false,
    purchasedBy: null,
    purchasedAt: null,
    createdAt: "2026-12-18T08:00:00Z",
    ...partial,
  };
}

const names = new Map<string, string | null>([
  ["me", "Selin"],
  ["mom", "Maman"],
]);

describe("buildShoppingList", () => {
  it("adds the foods in alert first, never those that are fine or unknown", () => {
    const list = buildShoppingList([], [food("k", "soon"), food("w", "ok", "pouch"), food("x", null)], names, "me", NOW);
    expect(list).toEqual([{ kind: "auto", productId: "k", label: "Croquettes" }]);
  });

  it("then the free items still to buy, oldest first", () => {
    const rows = [
      row({ id: "b", label: "Friandises", createdAt: "2026-12-18T10:00:00Z" }),
      row({ id: "a", label: "Litière", createdAt: "2026-12-17T10:00:00Z" }),
    ];
    const list = buildShoppingList(rows, [], names, "me", NOW);
    expect(list.map((entry) => entry.label)).toEqual(["Litière", "Friandises"]);
  });

  it("keeps what was bought today, crossed out with the buyer, and drops older purchases", () => {
    const rows = [
      row({ id: "t", label: "Litière", purchased: true, purchasedBy: "mom", purchasedAt: new Date(2026, 11, 18, 9).toISOString() }),
      row({ id: "y", label: "Shampoing", purchased: true, purchasedBy: "me", purchasedAt: new Date(2026, 11, 17, 20).toISOString() }),
      row({
        id: "z",
        label: "Croquettes",
        productId: "k",
        purchased: true,
        purchasedBy: "me",
        purchasedAt: new Date(2026, 11, 18, 10).toISOString(),
      }),
    ];
    expect(buildShoppingList(rows, [], names, "me", NOW)).toEqual([
      { kind: "bought", id: "t", label: "Litière", byName: "Maman", byMe: false, free: true },
      { kind: "bought", id: "z", label: "Croquettes", byName: "Selin", byMe: true, free: false },
    ]);
  });
});

describe("countToBuy and toBuyWords", () => {
  it("counts what is left to buy, not what was bought", () => {
    const rows = [
      row({ id: "a", label: "Litière" }),
      row({ id: "t", label: "Shampoing", purchased: true, purchasedAt: NOW.toISOString() }),
    ];
    const list = buildShoppingList(rows, [food("k", "urgent")], names, "me", NOW);
    expect(countToBuy(list)).toBe(2);
    expect(toBuyWords(1)).toBe("chose à acheter");
    expect(toBuyWords(3)).toBe("choses à acheter");
  });
});

describe("formatBoughtBy", () => {
  it("says who bought it", () => {
    expect(formatBoughtBy({ byName: "Maman", byMe: false })).toBe("Acheté par Maman");
    expect(formatBoughtBy({ byName: "Selin", byMe: true })).toBe("Acheté par toi");
    expect(formatBoughtBy({ byName: null, byMe: false })).toBe("Acheté");
  });
});

describe("outOfStockLabel", () => {
  it("names the missing food", () => {
    expect(outOfStockLabel("Croquettes")).toBe("Plus de croquettes");
    expect(outOfStockLabel("Pâtée")).toBe("Plus de pâtée");
  });
});

describe("validateShoppingLabel", () => {
  it("wants a short, non-empty label", () => {
    expect(validateShoppingLabel(" Litière ")).toBeNull();
    expect(validateShoppingLabel("   ")).toBe(SHOPPING_MESSAGES.labelMissing);
    expect(validateShoppingLabel("x".repeat(81))).toBe(SHOPPING_MESSAGES.labelTooLong);
  });
});

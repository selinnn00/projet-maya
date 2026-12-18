import { describe, expect, it } from "vitest";
import {
  STOCK_MESSAGES,
  computeRemaining,
  computeStockStatus,
  formatDaysLeft,
  formatEndDate,
  formatReserve,
  formatStockQuantity,
  levelLabel,
  simulateStock,
  stockLevel,
  stockProgress,
  validateCorrection,
  validatePurchase,
  type StockMovement,
} from "../../src/lib/stock";

let counter = 0;

/** A movement recorded at a given moment (defaults to noon of its day). */
function move(partial: Partial<StockMovement> & Pick<StockMovement, "type" | "quantity" | "occurredOn">): StockMovement {
  counter += 1;
  return {
    id: `m${counter}`,
    openedOn: null,
    createdAt: `${partial.occurredOn}T12:00:00Z`,
    ...partial,
  };
}

const bag = (openedOn: string | null, occurredOn = "2026-12-01", createdAt?: string) =>
  move({ type: "purchase", quantity: 2000, occurredOn, openedOn, ...(createdAt ? { createdAt } : {}) });

const correction = (quantity: number, occurredOn: string, createdAt?: string) =>
  move({ type: "correction", quantity, occurredOn, ...(createdAt ? { createdAt } : {}) });

describe("computeRemaining", () => {
  it("is unknown without any correction or purchase", () => {
    expect(computeRemaining([], 40, "2026-12-18")).toBeNull();
  });

  it("without a correction, opens the first purchase the day it was bought", () => {
    // Bought on the 1st, portions of the 1st to the 18th (18 × 40 g) taken out.
    expect(computeRemaining([bag(null)], 40, "2026-12-18")).toBe(1280);
  });

  it("starts from the first opened package, taking each day's portion in the morning", () => {
    // 2 kg opened on the 8th: 11 portions (8th to 18th) at 40 g.
    expect(computeRemaining([bag("2026-12-08")], 40, "2026-12-18")).toBe(1560);
  });

  it("matches the spec example: a 2 kg bag at 40 g/day lasts 50 days", () => {
    // The 50th portion is taken out on January 19th.
    expect(computeRemaining([bag("2026-12-01")], 40, "2027-01-19")).toBe(0);
    expect(computeRemaining([bag("2026-12-01")], 40, "2027-01-18")).toBe(40);
  });

  it("restarts from the latest correction", () => {
    const movements = [bag("2026-12-01"), correction(500, "2026-12-15")];
    // 500 g on the 15th once its portion is out, then the 16th, 17th and 18th.
    expect(computeRemaining(movements, 40, "2026-12-18")).toBe(380);
  });

  it("adds packages opened after the correction", () => {
    const movements = [correction(100, "2026-12-15"), bag("2026-12-16")];
    // 16th: 100 + 2000 − 40; 17th and 18th: − 40 each.
    expect(computeRemaining(movements, 40, "2026-12-18")).toBe(1980);
  });

  it("does not count a package opened the same day but recorded before the correction", () => {
    const movements = [
      bag("2026-12-15", "2026-12-15", "2026-12-15T08:00:00Z"),
      correction(1900, "2026-12-15", "2026-12-15T20:00:00Z"),
    ];
    expect(computeRemaining(movements, 40, "2026-12-15")).toBe(1900);
  });

  it("counts a package opened the same day and recorded after the correction", () => {
    const movements = [
      correction(0, "2026-12-15", "2026-12-15T08:00:00Z"),
      bag("2026-12-15", "2026-12-15", "2026-12-15T20:00:00Z"),
    ];
    expect(computeRemaining(movements, 40, "2026-12-15")).toBe(2000);
  });

  it("keeps the reserve closed while what is open covers the day", () => {
    const movements = [correction(400, "2026-12-18"), bag(null), bag("2026-12-25")];
    expect(computeRemaining(movements, 40, "2026-12-18")).toBe(400);
  });

  it("never goes below zero, even when a package is opened after running out", () => {
    // 100 g on the 1st runs out on the 4th; the bag opened on the 10th only loses that day's portion.
    const movements = [correction(100, "2026-12-01"), bag("2026-12-10")];
    expect(computeRemaining(movements, 40, "2026-12-10")).toBe(1960);
  });

  it("freezes when the food is not eaten any more", () => {
    expect(computeRemaining([correction(800, "2026-12-01")], 0, "2026-12-18")).toBe(800);
  });

  it("works with pouches: a pack of 12 at half a pouch a day lasts 24 days", () => {
    const pack = move({ type: "purchase", quantity: 12, occurredOn: "2026-12-01", openedOn: "2026-12-01" });
    expect(computeRemaining([pack], 0.5, "2026-12-24")).toBe(0);
    expect(computeRemaining([pack], 0.5, "2026-12-18")).toBe(3);
  });
});

describe("simulateStock: automatic opening", () => {
  it("opens a reserve package the first day what is open is not enough", () => {
    const reserve = bag(null, "2026-12-10");
    // 60 g on the 15th; 20 g after the 16th, less than a portion: the bag opens on the 17th.
    const result = simulateStock([correction(60, "2026-12-15"), reserve], 40, "2026-12-18");
    expect(result).toMatchObject({ remaining: 1940, reserve: [], currentPackageSize: 2000, shortToday: false });
    expect(result?.autoOpened).toEqual([{ id: reserve.id, on: "2026-12-17" }]);
  });

  it("does not open a package before the day it was bought", () => {
    // Empty from the 10th, bag bought on the 15th: portions of the 15th to the 18th.
    const movements = [correction(0, "2026-12-10"), bag(null, "2026-12-15")];
    expect(computeRemaining(movements, 40, "2026-12-18")).toBe(1840);
  });

  it("opens the oldest package first, and only one when it is enough", () => {
    const older = bag(null, "2026-12-01");
    const newer = bag(null, "2026-12-05");
    const result = simulateStock([correction(10, "2026-12-17"), newer, older], 40, "2026-12-18");
    expect(result?.autoOpened).toEqual([{ id: older.id, on: "2026-12-18" }]);
    expect(result?.reserve).toEqual([newer]);
    expect(result?.remaining).toBe(1970);
  });

  it("works with pouches", () => {
    const pack = move({ type: "purchase", quantity: 12, occurredOn: "2026-12-01" });
    expect(computeRemaining([correction(0.25, "2026-12-17"), pack], 0.5, "2026-12-18")).toBe(11.75);
  });

  it("gives the size of the package being eaten", () => {
    const small = move({ type: "purchase", quantity: 400, occurredOn: "2026-12-10" });
    expect(simulateStock([correction(20, "2026-12-17"), small], 40, "2026-12-18")?.currentPackageSize).toBe(400);
    expect(simulateStock([correction(500, "2026-12-18")], 40, "2026-12-18")?.currentPackageSize).toBeNull();
  });
});

describe("computeStockStatus", () => {
  it("gives days left, end date and level", () => {
    const status = computeStockStatus([correction(1200, "2026-12-18")], 40, "2026-12-18");
    // 30 more days after today: until the 17th of January.
    expect(status).toEqual({
      known: true,
      remaining: 1200,
      daysLeft: 30,
      endDate: "2027-01-17",
      openDaysLeft: 30,
      openEndDate: "2027-01-17",
      level: "ok",
      shortToday: false,
    });
  });

  it("counts from tomorrow: 200 g left after today's portion lasts until the 23rd", () => {
    const status = computeStockStatus([correction(200, "2026-12-18")], 40, "2026-12-18");
    expect(status).toMatchObject({ daysLeft: 5, endDate: "2026-12-23", level: "soon" });
  });

  it("counts the reserve in the days left", () => {
    const status = computeStockStatus([correction(240, "2026-12-18"), bag(null)], 40, "2026-12-18");
    expect(status).toMatchObject({ remaining: 240, daysLeft: 56, level: "ok" });
  });

  it("gives the open package's own days apart from the reserve", () => {
    const packs = [1, 2, 3, 4].map(() => move({ type: "purchase", quantity: 12, occurredOn: "2026-12-18" }));
    const status = computeStockStatus([correction(5.5, "2026-12-18"), ...packs], 0.5, "2026-12-18");
    expect(status).toMatchObject({
      remaining: 5.5,
      openDaysLeft: 11,
      openEndDate: "2026-12-29",
      daysLeft: 107,
      endDate: "2027-04-04",
    });
  });

  it("says when today's portion could not be prepared and nothing is in reserve", () => {
    const status = computeStockStatus([correction(20, "2026-12-17")], 40, "2026-12-18");
    expect(status).toMatchObject({ remaining: 0, daysLeft: 0, endDate: null, level: "empty", shortToday: true });
  });

  it("does not count today again on the day of a correction", () => {
    const status = computeStockStatus([correction(20, "2026-12-18")], 40, "2026-12-18");
    expect(status).toMatchObject({ remaining: 20, daysLeft: 0, level: "urgent", shortToday: false });
  });

  it("has no end date when the food is not eaten", () => {
    const status = computeStockStatus([correction(800, "2026-12-18")], 0, "2026-12-18");
    expect(status).toMatchObject({ known: true, daysLeft: null, endDate: null, level: "ok" });
  });

  it("is unknown without data", () => {
    expect(computeStockStatus([], 40, "2026-12-18")).toEqual({ known: false });
  });
});

describe("stockLevel", () => {
  it("follows the 7 / 3 / 0 day thresholds", () => {
    expect(stockLevel(500, 8)).toBe("ok");
    expect(stockLevel(280, 7)).toBe("soon");
    expect(stockLevel(160, 4)).toBe("soon");
    expect(stockLevel(120, 3)).toBe("urgent");
    expect(stockLevel(20, 0)).toBe("urgent");
    expect(stockLevel(0, 0)).toBe("empty");
    expect(stockLevel(300, null)).toBe("ok");
  });
});

describe("levelLabel", () => {
  it("names each alert", () => {
    expect(levelLabel("ok")).toBeNull();
    expect(levelLabel("soon")).toBe("Bientôt à racheter");
    expect(levelLabel("urgent")).toBe("À racheter vite");
    expect(levelLabel("empty")).toBe("Épuisé");
  });
});

describe("formatStockQuantity", () => {
  it("shows grams, then kilograms from 1 kg", () => {
    expect(formatStockQuantity(850.4, "g")).toBe("850\u00a0g");
    expect(formatStockQuantity(1000, "g")).toBe("1\u00a0kg");
    expect(formatStockQuantity(1280, "g")).toBe("1,2\u00a0kg");
  });

  it("shows pouches rounded down to a quarter", () => {
    expect(formatStockQuantity(0, "pouch")).toBe("0 sachet");
    expect(formatStockQuantity(0.75, "pouch")).toBe("¾ sachet");
    expect(formatStockQuantity(1, "pouch")).toBe("1 sachet");
    expect(formatStockQuantity(6.5, "pouch")).toBe("6\u00a0½ sachets");
    expect(formatStockQuantity(3.6, "pouch")).toBe("3\u00a0½ sachets");
    expect(formatStockQuantity(12, "pouch")).toBe("12 sachets");
  });
});

describe("formatDaysLeft and formatEndDate", () => {
  it("writes days and the end date in French", () => {
    expect(formatDaysLeft(1)).toBe("1 jour");
    expect(formatDaysLeft(30)).toBe("30 jours");
    expect(formatEndDate("2027-01-17")).toBe("jusqu'au 17 janvier");
  });
});

describe("stockProgress", () => {
  it("is the share of one package left, between 0 and 1", () => {
    expect(stockProgress(1000, 2000)).toBe(0.5);
    expect(stockProgress(3000, 2000)).toBe(1);
    expect(stockProgress(0, 2000)).toBe(0);
    expect(stockProgress(10, 0)).toBe(0);
  });
});

describe("formatReserve", () => {
  it("agrees with the count", () => {
    expect(formatReserve(1)).toBe("1 paquet en réserve");
    expect(formatReserve(3)).toBe("3 paquets en réserve");
  });
});

describe("validateCorrection", () => {
  it("accepts zero and positive quantities", () => {
    expect(validateCorrection(0, "g")).toBeNull();
    expect(validateCorrection(850, "g")).toBeNull();
    expect(validateCorrection(-1, "g")).toBe(STOCK_MESSAGES.quantityInvalid);
    expect(validateCorrection(Number.NaN, "pouch")).toBe(STOCK_MESSAGES.quantityInvalid);
  });

  it("wants whole grams and quarters of a pouch", () => {
    expect(validateCorrection(850.5, "g")).toBe(STOCK_MESSAGES.gramsWhole);
    expect(validateCorrection(5.75, "pouch")).toBeNull();
    expect(validateCorrection(0.1, "pouch")).toBe(STOCK_MESSAGES.pouchQuarter);
  });
});

describe("validatePurchase", () => {
  it("checks the number of packages", () => {
    expect(validatePurchase(1, 2000, "g")).toBeNull();
    expect(validatePurchase(2, 12, "pouch")).toBeNull();
    expect(validatePurchase(0, 2000, "g")).toBe(STOCK_MESSAGES.countInvalid);
    expect(validatePurchase(1.5, 2000, "g")).toBe(STOCK_MESSAGES.countInvalid);
  });

  it("checks the package size", () => {
    expect(validatePurchase(1, 1500, "g")).toBeNull();
    expect(validatePurchase(1, 0, "g")).toBe(STOCK_MESSAGES.sizeInvalid);
    expect(validatePurchase(1, Number.NaN, "g")).toBe(STOCK_MESSAGES.sizeInvalid);
    expect(validatePurchase(1, 50000, "g")).toBe(STOCK_MESSAGES.sizeInvalid);
    expect(validatePurchase(1, 100, "pouch")).toBe(STOCK_MESSAGES.sizeInvalid);
    expect(validatePurchase(1, 1.5, "pouch")).toBe(STOCK_MESSAGES.pouchWhole);
  });
});

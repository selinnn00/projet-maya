import { describe, expect, it } from "vitest";
import {
  FEEDING_MESSAGES,
  buildFoodGroups,
  formatDailyTotal,
  parseGrams,
  validateMeal,
} from "../../src/lib/feeding";

const kibble = {
  id: "p-kibble",
  name: "Croquettes Royal Canin Sterilised",
  category: "kibble",
  unit: "g",
  meal_schedule: [
    { id: "m-2330", time_of_day: "23:30:00", quantity: 10, active: true },
    { id: "m-0700", time_of_day: "07:00:00", quantity: 10, active: true },
    { id: "m-1500", time_of_day: "15:00:00", quantity: 10, active: true },
    { id: "m-off", time_of_day: "10:00:00", quantity: 5, active: false },
  ],
};

const wetFood = {
  id: "p-wet",
  name: "Pâtée Royal Canin Sterilised en sauce",
  category: "wet_food",
  unit: "pouch",
  meal_schedule: [
    { id: "m-1800", time_of_day: "18:00:00", quantity: 0.25, active: true },
    { id: "m-1200", time_of_day: "12:00:00", quantity: 0.25, active: true },
  ],
};

const treats = { id: "p-treats", name: "Friandises", category: "treat", unit: "g", meal_schedule: [] };

describe("buildFoodGroups", () => {
  it("puts kibble first, then wet food, then other foods", () => {
    const groups = buildFoodGroups([treats, wetFood, kibble]);
    expect(groups.map((group) => group.label)).toEqual(["Croquettes", "Pâtée", "Friandises"]);
  });

  it("keeps only active meals, sorted by time", () => {
    const [group] = buildFoodGroups([kibble]);
    expect(group.meals.map((meal) => meal.id)).toEqual(["m-0700", "m-1500", "m-2330"]);
  });

  it("adds up the daily total of active meals", () => {
    const [kibbleGroup, wetGroup] = buildFoodGroups([kibble, wetFood]);
    expect(kibbleGroup.dailyTotal).toBe(30);
    expect(wetGroup.dailyTotal).toBe(0.5);
    expect(wetGroup.unit).toBe("pouch");
  });

  it("avoids float leftovers in the total", () => {
    const food = {
      ...wetFood,
      meal_schedule: [
        { id: "a", time_of_day: "08:00:00", quantity: 0.1, active: true },
        { id: "b", time_of_day: "09:00:00", quantity: 0.2, active: true },
      ],
    };
    expect(buildFoodGroups([food])[0].dailyTotal).toBe(0.3);
  });

  it("keeps a food without meals, with a zero total", () => {
    const [group] = buildFoodGroups([treats]);
    expect(group.meals).toEqual([]);
    expect(group.dailyTotal).toBe(0);
  });
});

describe("formatDailyTotal", () => {
  it("shows the amount per day", () => {
    expect(formatDailyTotal(40, "g")).toBe("40 g / jour");
    expect(formatDailyTotal(0.5, "pouch")).toBe("½ sachet / jour");
  });

  it("says when nothing is planned", () => {
    expect(formatDailyTotal(0, "g")).toBe("Aucun repas");
  });
});

describe("validateMeal", () => {
  it("accepts a valid meal", () => {
    expect(validateMeal("07:00", 10, "g")).toBeNull();
    expect(validateMeal("12:00", 0.25, "pouch")).toBeNull();
  });

  it("needs a time", () => {
    expect(validateMeal("", 10, "g")).toBe(FEEDING_MESSAGES.timeMissing);
  });

  it("needs a positive quantity", () => {
    expect(validateMeal("07:00", 0, "g")).toBe(FEEDING_MESSAGES.quantityInvalid);
    expect(validateMeal("07:00", Number.NaN, "g")).toBe(FEEDING_MESSAGES.quantityInvalid);
  });

  it("catches typos that are far too large", () => {
    expect(validateMeal("07:00", 1000, "g")).toBe(FEEDING_MESSAGES.quantityTooHigh);
    expect(validateMeal("07:00", 7.5, "g")).toBe(FEEDING_MESSAGES.gramsWhole);
    expect(validateMeal("12:00", 5, "pouch")).toBe(FEEDING_MESSAGES.quantityTooHigh);
  });
});

describe("parseGrams", () => {
  it("reads a French or English decimal", () => {
    expect(parseGrams("10")).toBe(10);
    expect(parseGrams("7,5")).toBe(7.5);
    expect(parseGrams(" 7.5 ")).toBe(7.5);
  });

  it("returns NaN for an empty or invalid field", () => {
    expect(parseGrams("")).toBeNaN();
    expect(parseGrams("dix")).toBeNaN();
  });
});

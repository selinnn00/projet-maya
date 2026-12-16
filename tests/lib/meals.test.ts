import { describe, expect, it } from "vitest";
import {
  buildTodayMeals,
  dayBounds,
  formatMealTime,
  formatQuantity,
  mealLabel,
  type MealCheck,
  type ScheduledMeal,
} from "../../src/lib/meals";

const kibbleMorning: ScheduledMeal = {
  id: "s-08",
  timeOfDay: "08:00:00",
  quantity: 10,
  label: "Croquettes",
  unit: "g",
};
const wetNoon: ScheduledMeal = {
  id: "s-12",
  timeOfDay: "12:00:00",
  quantity: 1,
  label: "Pâtée",
  unit: "pouch",
};
const kibbleMidnight: ScheduledMeal = { ...kibbleMorning, id: "s-00", timeOfDay: "00:00:00" };

const names = new Map<string, string | null>([
  ["me", "Selin"],
  ["mom", "Maman"],
  ["nameless", null],
]);

describe("buildTodayMeals", () => {
  it("sorts the plan by time, midnight first", () => {
    const meals = buildTodayMeals([wetNoon, kibbleMorning, kibbleMidnight], [], names, "me");
    expect(meals.map((meal) => meal.id)).toEqual(["s-00", "s-08", "s-12"]);
  });

  it("leaves unchecked meals with no check", () => {
    const [meal] = buildTodayMeals([kibbleMorning], [], names, "me");
    expect(meal.check).toBeNull();
  });

  it("shows who checked a meal and whether it was me", () => {
    const checks: MealCheck[] = [
      { eventId: "e1", mealScheduleId: "s-08", authorId: "mom" },
      { eventId: "e2", mealScheduleId: "s-12", authorId: "me" },
    ];
    const [morning, noon] = buildTodayMeals([kibbleMorning, wetNoon], checks, names, "me");
    expect(morning.check).toEqual({ eventId: "e1", byName: "Maman", byMe: false });
    expect(noon.check).toEqual({ eventId: "e2", byName: "Selin", byMe: true });
  });

  it("keeps the first check when a meal was checked twice", () => {
    const checks: MealCheck[] = [
      { eventId: "first", mealScheduleId: "s-08", authorId: "mom" },
      { eventId: "second", mealScheduleId: "s-08", authorId: "me" },
    ];
    const [meal] = buildTodayMeals([kibbleMorning], checks, names, "me");
    expect(meal.check?.eventId).toBe("first");
  });

  it("has no name for a deleted account or a member without first name", () => {
    const checks: MealCheck[] = [
      { eventId: "e1", mealScheduleId: "s-08", authorId: null },
      { eventId: "e2", mealScheduleId: "s-12", authorId: "nameless" },
    ];
    const [morning, noon] = buildTodayMeals([kibbleMorning, wetNoon], checks, names, "me");
    expect(morning.check?.byName).toBeNull();
    expect(noon.check?.byName).toBeNull();
  });
});

describe("dayBounds", () => {
  it("goes from local midnight to the next local midnight", () => {
    const { start, end } = dayBounds(new Date(2026, 11, 16, 23, 59));
    expect(start).toEqual(new Date(2026, 11, 16, 0, 0));
    expect(end).toEqual(new Date(2026, 11, 17, 0, 0));
  });

  it("handles the last day of the year", () => {
    const { end } = dayBounds(new Date(2026, 11, 31, 12, 0));
    expect(end).toEqual(new Date(2027, 0, 1, 0, 0));
  });
});

describe("formatMealTime", () => {
  it("drops the seconds", () => {
    expect(formatMealTime("08:30:00")).toBe("08:30");
  });
});

describe("formatQuantity", () => {
  it.each([
    [10, "g", "10 g"],
    [7.5, "g", "7,5 g"],
    [0.25, "pouch", "¼ sachet"],
    [0.5, "pouch", "½ sachet"],
    [0.75, "pouch", "¾ sachet"],
    [1, "pouch", "1 sachet"],
    [1.5, "pouch", "1,5 sachet"],
    [2, "pouch", "2 sachets"],
  ] as const)("%s %s is %s", (quantity, unit, expected) => {
    expect(formatQuantity(quantity, unit)).toBe(expected);
  });
});

describe("mealLabel", () => {
  it("uses a short name for known categories", () => {
    expect(mealLabel("kibble", "Croquettes Royal Canin Sterilised")).toBe("Croquettes");
    expect(mealLabel("wet_food", "Pâtée Royal Canin Sterilised en sauce")).toBe("Pâtée");
  });

  it("falls back to the product name for other categories", () => {
    expect(mealLabel("treat", "Friandises")).toBe("Friandises");
  });
});

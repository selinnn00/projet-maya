import { describe, expect, it } from "vitest";
import { GREETING_SLOTS, formatGreeting, getGreeting } from "../../src/lib/greeting";
import { isInSlot } from "../../src/lib/illustration";

/** Builds a local date at the given time (the day itself does not matter). */
function at(time: string): Date {
  const [hours, minutes] = time.split(":").map(Number);
  return new Date(2026, 11, 16, hours, minutes);
}

describe("getGreeting", () => {
  it.each([
    ["04:59", "Bonne nuit"],
    ["05:00", "Bonjour"],
    ["11:59", "Bonjour"],
    ["12:00", "Bon après-midi"],
    ["17:59", "Bon après-midi"],
    ["18:00", "Bonsoir"],
    ["21:59", "Bonsoir"],
    ["22:00", "Bonne nuit"],
    ["00:00", "Bonne nuit"],
  ])("at %s says %s", (time, greeting) => {
    expect(getGreeting(at(time))).toBe(greeting);
  });
});

describe("formatGreeting", () => {
  it("adds the first name", () => {
    expect(formatGreeting(at("19:00"), "Selin")).toBe("Bonsoir Selin\u00a0!");
  });

  it("works without a first name", () => {
    expect(formatGreeting(at("08:00"), null)).toBe("Bonjour\u00a0!");
  });
});

describe("GREETING_SLOTS", () => {
  it("covers every minute of the day exactly once", () => {
    for (let minute = 0; minute < 24 * 60; minute++) {
      const matches = GREETING_SLOTS.filter((slot) => isInSlot(minute, slot));
      expect(matches, `minute ${minute}`).toHaveLength(1);
    }
  });
});

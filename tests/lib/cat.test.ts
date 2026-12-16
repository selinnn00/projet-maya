import { describe, expect, it } from "vitest";
import { ageInMonths, formatCatAge } from "../../src/lib/cat";

const today = new Date(2026, 11, 16, 20, 0); // 16 December 2026, 20:00 local

describe("ageInMonths", () => {
  it("counts a full month only once the day is reached", () => {
    expect(ageInMonths("2026-11-16", today)).toBe(1);
    expect(ageInMonths("2026-11-17", today)).toBe(0);
  });

  it("works across years", () => {
    expect(ageInMonths("2024-12-16", today)).toBe(24);
    expect(ageInMonths("2024-12-17", today)).toBe(23);
  });
});

describe("formatCatAge", () => {
  it.each([
    ["2024-06-01", "2 ans"],
    ["2025-12-16", "1 an"],
    ["2025-12-17", "11 mois"],
    ["2026-04-10", "8 mois"],
    ["2026-12-01", "moins d'un mois"],
  ])("born %s is %s", (birthDate, expected) => {
    expect(formatCatAge(birthDate, today)).toBe(expected);
  });

  it("returns null without a birth date", () => {
    expect(formatCatAge(null, today)).toBeNull();
  });

  it("returns null for a date in the future", () => {
    expect(formatCatAge("2027-01-01", today)).toBeNull();
  });
});

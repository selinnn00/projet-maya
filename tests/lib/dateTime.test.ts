import { describe, expect, it } from "vitest";
import {
  addDays,
  daysBetween,
  formatClock,
  formatToday,
  msUntilNextMinute,
  toLocalDateString,
} from "../../src/lib/dateTime";

describe("formatToday", () => {
  it("writes the weekday, day and month in French, capitalized", () => {
    expect(formatToday(new Date(2026, 11, 17, 0, 13))).toBe("Jeudi 17 décembre");
  });

  it("works for the first of the month", () => {
    expect(formatToday(new Date(2027, 0, 1, 9, 0))).toBe("Vendredi 1 janvier");
  });
});

describe("formatClock", () => {
  it("uses two digits for hours and minutes", () => {
    expect(formatClock(new Date(2026, 11, 17, 0, 13))).toBe("00:13");
    expect(formatClock(new Date(2026, 11, 17, 21, 5))).toBe("21:05");
  });
});

describe("msUntilNextMinute", () => {
  it("counts down to the next whole minute", () => {
    expect(msUntilNextMinute(new Date(2026, 11, 17, 0, 13, 45, 500))).toBe(14_500);
  });

  it("waits a full minute when exactly on the minute", () => {
    expect(msUntilNextMinute(new Date(2026, 11, 17, 0, 14, 0, 0))).toBe(60_000);
  });
});

describe("toLocalDateString", () => {
  it("uses the local calendar day", () => {
    expect(toLocalDateString(new Date(2026, 0, 5, 23, 30))).toBe("2026-01-05");
  });
});

describe("daysBetween", () => {
  it("counts whole days, across months and summer time", () => {
    expect(daysBetween("2026-12-17", "2026-12-17")).toBe(0);
    expect(daysBetween("2026-12-17", "2027-01-16")).toBe(30);
    expect(daysBetween("2026-03-28", "2026-03-30")).toBe(2);
    expect(daysBetween("2026-12-20", "2026-12-17")).toBe(-3);
  });
});

describe("addDays", () => {
  it("moves across months and years", () => {
    expect(addDays("2026-12-17", 30)).toBe("2027-01-16");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });
});

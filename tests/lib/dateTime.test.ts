import { describe, expect, it } from "vitest";
import { formatClock, formatToday, msUntilNextMinute } from "../../src/lib/dateTime";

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

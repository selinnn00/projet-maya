import { describe, expect, it } from "vitest";
import {
  HEALTH_MESSAGES,
  addMonths,
  careLevel,
  careReminder,
  careStatus,
  formatCareDate,
  formatDue,
  sortHistory,
  suggestNextDate,
  validateCare,
  type CareRecord,
} from "../../src/lib/health";

const TODAY = "2026-12-18";

function record(partial: Partial<CareRecord> & Pick<CareRecord, "id" | "doneOn">): CareRecord {
  return { kind: "vaccine", nextDate: null, note: null, ...partial };
}

describe("addMonths and suggestNextDate", () => {
  it("adds a year for a vaccine and three months for deworming", () => {
    expect(suggestNextDate("vaccine", "2026-12-21")).toBe("2027-12-21");
    expect(suggestNextDate("deworming", "2026-11-02")).toBe("2027-02-02");
  });

  it("keeps the end of a shorter month", () => {
    expect(addMonths("2026-11-30", 3)).toBe("2027-02-28");
    expect(addMonths("2028-02-29", 12)).toBe("2029-02-28");
  });
});

describe("careLevel", () => {
  it("warns 14 days before, urgently 3 days before, and once the date is past", () => {
    expect(careLevel(null)).toBe("ok");
    expect(careLevel(15)).toBe("ok");
    expect(careLevel(14)).toBe("soon");
    expect(careLevel(4)).toBe("soon");
    expect(careLevel(3)).toBe("urgent");
    expect(careLevel(0)).toBe("urgent");
    expect(careLevel(-1)).toBe("late");
  });
});

describe("careStatus", () => {
  it("uses the most recent one of that kind", () => {
    const records = [
      record({ id: "old", doneOn: "2025-12-21", nextDate: "2026-12-21" }),
      record({ id: "dew", kind: "deworming", doneOn: "2026-12-01", nextDate: "2027-03-01" }),
      record({ id: "older", doneOn: "2024-12-21", nextDate: "2025-12-21" }),
    ];
    const status = careStatus(records, "vaccine", TODAY);
    expect(status.last?.id).toBe("old");
    expect(status.nextDate).toBe("2026-12-21");
    expect(status.daysLeft).toBe(3);
    expect(status.level).toBe("urgent");
  });

  it("is empty when nothing was recorded", () => {
    expect(careStatus([], "deworming", TODAY)).toEqual({
      kind: "deworming",
      last: null,
      nextDate: null,
      daysLeft: null,
      level: "ok",
    });
  });
});

describe("formatDue and careReminder", () => {
  it("says how far the next date is", () => {
    expect(formatDue(0)).toBe("Aujourd'hui");
    expect(formatDue(1)).toBe("Demain");
    expect(formatDue(3)).toBe("Dans 3 jours");
    expect(formatDue(-1)).toBe("En retard d'1 jour");
    expect(formatDue(-2)).toBe("En retard de 2 jours");
  });

  it("reminds on Accueil only within 14 days", () => {
    const at = (daysLeft: number) => careReminder({ kind: "vaccine", last: null, nextDate: "x", daysLeft, level: careLevel(daysLeft) });
    expect(at(20)).toBeNull();
    expect(at(3)).toBe("Vaccin dans 3 jours");
    expect(at(1)).toBe("Vaccin demain");
    expect(at(0)).toBe("Vaccin aujourd'hui");
    expect(at(-2)).toBe("Vaccin en retard de 2 jours");
  });
});

describe("formatCareDate", () => {
  it("adds the year only for another year", () => {
    expect(formatCareDate("2026-12-21", TODAY)).toBe("21 décembre");
    expect(formatCareDate("2025-12-21", TODAY)).toBe("21 déc. 2025");
  });
});

describe("validateCare", () => {
  it("accepts an old date with no next date planned", () => {
    expect(validateCare("2025-12-18", null, "", TODAY)).toBeNull();
  });

  it("wants a past day and a later next date", () => {
    expect(validateCare("2026-12-18", "2027-12-18", "", TODAY)).toBeNull();
    expect(validateCare("", "2027-12-18", "", TODAY)).toBe(HEALTH_MESSAGES.doneMissing);
    expect(validateCare("2026-12-19", "2027-12-19", "", TODAY)).toBe(HEALTH_MESSAGES.doneInFuture);
    expect(validateCare("2026-12-18", "", "", TODAY)).toBe(HEALTH_MESSAGES.nextMissing);
    expect(validateCare("2026-12-18", "2026-12-18", "", TODAY)).toBe(HEALTH_MESSAGES.nextTooEarly);
    expect(validateCare("2026-12-18", "2027-12-18", "x".repeat(2001), TODAY)).toBe(HEALTH_MESSAGES.noteTooLong);
  });
});

describe("sortHistory", () => {
  it("puts the newest first", () => {
    const sorted = sortHistory([record({ id: "a", doneOn: "2025-01-01" }), record({ id: "b", doneOn: "2026-06-01" })]);
    expect(sorted.map((r) => r.id)).toEqual(["b", "a"]);
  });
});

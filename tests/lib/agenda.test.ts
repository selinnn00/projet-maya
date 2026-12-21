import { describe, expect, it } from "vitest";
import {
  AGENDA_MESSAGES,
  appointmentReminders,
  authorLabel,
  buildAgenda,
  dotsByDay,
  draftColumns,
  draftFrom,
  formatDay,
  formatMonth,
  hasAppointmentFor,
  itemsOfDay,
  monthDays,
  newDraft,
  parseWeight,
  shiftMonth,
  validateDraft,
  type AgendaEvent,
  type EventDraft,
} from "../../src/lib/agenda";
import type { FoodStock, StockStatus } from "../../src/lib/stock";

const TODAY = "2026-12-20";

function event(partial: Partial<AgendaEvent> & Pick<AgendaEvent, "id" | "type" | "day">): AgendaEvent {
  return {
    time: "12:00",
    title: null,
    purpose: null,
    note: null,
    value: null,
    nextDate: null,
    authorId: null,
    ...partial,
  };
}

function food(status: Partial<Extract<StockStatus, { known: true }>>): FoodStock {
  return {
    productId: "kibble",
    label: "Croquettes",
    productName: "Croquettes",
    unit: "g",
    packageSize: 2000,
    currentPackageSize: 2000,
    dailyConsumption: 40,
    status: {
      known: true,
      remaining: 200,
      daysLeft: 5,
      endDate: "2026-12-25",
      openDaysLeft: 5,
      openEndDate: "2026-12-25",
      level: "soon",
      shortToday: false,
      ...status,
    },
    reserveCount: 0,
    reservePackages: [],
  };
}

function draft(partial: Partial<EventDraft>): EventDraft {
  return { ...newDraft(TODAY), kind: "appointment", ...partial };
}

const titles = (events: AgendaEvent[], foods: FoodStock[] = []) =>
  buildAgenda(events, foods, TODAY).map((item) => item.title);

describe("calendar", () => {
  it("covers the month with whole weeks starting on Monday", () => {
    const days = monthDays("2026-12-20");
    expect(days[0]).toEqual({ day: "2026-11-30", inMonth: false });
    expect(days[1]).toEqual({ day: "2026-12-01", inMonth: true });
    expect(days).toHaveLength(35);
    expect(days.at(-1)).toEqual({ day: "2027-01-03", inMonth: false });
  });

  it("handles months of exactly four weeks and of six", () => {
    expect(monthDays("2027-02-10")).toHaveLength(28);
    expect(monthDays("2026-08-01")).toHaveLength(42);
  });

  it("goes over the end of the year", () => {
    expect(shiftMonth("2026-12-20", 1)).toBe("2027-01-01");
    expect(shiftMonth("2027-01-31", -1)).toBe("2026-12-01");
    expect(shiftMonth("2027-01-31", 1)).toBe("2027-02-01");
  });

  it("names months and days in French", () => {
    expect(formatMonth(TODAY)).toBe("Décembre 2026");
    expect(formatDay(TODAY)).toBe("Dimanche 20 décembre");
  });
});

describe("buildAgenda", () => {
  it("names each kind of event", () => {
    expect(
      titles([
        event({ id: "1", type: "appointment", day: TODAY, purpose: "vaccine" }),
        event({ id: "2", type: "appointment", day: TODAY, title: "Contrôle" }),
        event({ id: "3", type: "appointment", day: TODAY }),
        event({ id: "4", type: "nails", day: TODAY }),
        event({ id: "5", type: "care", day: TODAY, title: "Brossage" }),
        event({ id: "6", type: "weighing", day: TODAY, value: 4.3 }),
        event({ id: "7", type: "deworming", day: TODAY }),
      ]),
    ).toEqual([
      "Rendez-vous vaccin",
      "Rendez-vous : Contrôle",
      "Rendez-vous",
      "Ongles coupés",
      "Brossage",
      "Pesée : 4,3\u00a0kg",
      "Vermifuge fait",
    ]);
  });

  it("shows the next care around its date, hollow", () => {
    const items = buildAgenda(
      [event({ id: "v", type: "vaccine", day: "2026-03-12", nextDate: "2027-03-12" })],
      [],
      TODAY,
    );
    const planned = items.find((item) => item.planned);
    expect(planned).toMatchObject({ day: "2027-03-12", title: "Vaccin à prévoir vers le 12 mars", event: null });
  });

  it("only uses the last vaccine for the next date", () => {
    const planned = buildAgenda(
      [
        event({ id: "old", type: "vaccine", day: "2025-03-12", nextDate: "2026-03-12" }),
        event({ id: "new", type: "vaccine", day: "2026-03-14", nextDate: "2027-03-14" }),
      ],
      [],
      TODAY,
    ).filter((item) => item.planned);
    expect(planned.map((item) => item.day)).toEqual(["2027-03-14"]);
  });

  it("shows the end of the stock, then nothing for a food no meal uses", () => {
    const [end] = buildAgenda([], [food({})], TODAY);
    expect(end).toMatchObject({ day: "2026-12-25", title: "Croquettes : fin du stock", planned: true });
    expect(titles([], [food({ daysLeft: null, endDate: null, level: "ok" })])).toEqual([]);
  });

  it("puts the last portion and an empty stock on today", () => {
    const [last] = buildAgenda([], [food({ daysLeft: 0, endDate: null, level: "urgent" })], TODAY);
    expect(last).toMatchObject({ day: TODAY, title: "Croquettes : fin du stock", planned: true });
    const [empty] = buildAgenda([], [food({ daysLeft: 0, endDate: null, level: "empty", remaining: 0 })], TODAY);
    expect(empty).toMatchObject({ day: TODAY, title: "Croquettes : stock épuisé", planned: false });
  });
});

describe("appointment replacing a care reminder", () => {
  const lastVaccine = event({ id: "v", type: "vaccine", day: "2025-12-22", nextDate: "2026-12-22" });
  const booked = (day: string) => event({ id: "a", type: "appointment", day, time: "14:30", purpose: "vaccine" });

  it("hides the reminder while the appointment is upcoming, today included", () => {
    expect(titles([lastVaccine, booked("2027-01-05")])).toEqual(["Vaccin fait", "Rendez-vous vaccin"]);
    expect(hasAppointmentFor([lastVaccine, booked(TODAY)], "vaccine", TODAY)).toBe(true);
  });

  it("brings it back once the appointment is past and nothing was recorded", () => {
    expect(hasAppointmentFor([lastVaccine, booked("2026-12-19")], "vaccine", TODAY)).toBe(false);
    expect(titles([lastVaccine, booked("2026-12-19")])).toContain("Vaccin à prévoir vers le 22 décembre");
  });

  it("does not hide the other care, nor for another reason", () => {
    expect(hasAppointmentFor([booked("2027-01-05")], "deworming", TODAY)).toBe(false);
    const other = event({ id: "o", type: "appointment", day: "2027-01-05", title: "Contrôle" });
    expect(hasAppointmentFor([other], "vaccine", TODAY)).toBe(false);
  });

  it("stops counting once the care is recorded that day", () => {
    const done = event({ id: "d", type: "vaccine", day: TODAY, nextDate: "2027-12-20" });
    expect(hasAppointmentFor([booked(TODAY), done], "vaccine", TODAY)).toBe(false);
    expect(appointmentReminders([booked(TODAY), done], TODAY)).toEqual([]);
  });
});

describe("appointmentReminders", () => {
  it("shows only today and tomorrow, in order", () => {
    const reminders = appointmentReminders(
      [
        event({ id: "later", type: "appointment", day: "2026-12-22", time: "09:00" }),
        event({ id: "tomorrow", type: "appointment", day: "2026-12-21", time: "14:30", purpose: "vaccine" }),
        event({ id: "today", type: "appointment", day: TODAY, time: "18:00", title: "Contrôle" }),
        event({ id: "past", type: "appointment", day: "2026-12-19", time: "18:00" }),
        event({ id: "nails", type: "nails", day: TODAY }),
      ],
      TODAY,
    );
    expect(reminders).toEqual([
      { id: "today", text: "Rendez-vous : Contrôle, aujourd'hui à 18:00" },
      { id: "tomorrow", text: "Rendez-vous vaccin, demain à 14:30" },
    ]);
  });
});

describe("days", () => {
  const items = buildAgenda(
    [
      event({ id: "note", type: "note", day: TODAY, note: "Elle a peu mangé" }),
      event({ id: "late", type: "appointment", day: TODAY, time: "18:00" }),
      event({ id: "early", type: "appointment", day: TODAY, time: "09:00" }),
      event({ id: "other", type: "nails", day: "2026-12-21" }),
    ],
    [food({ endDate: "2026-12-21", daysLeft: 1 })],
    TODAY,
  );

  it("lists a day with its appointments first, by time", () => {
    expect(itemsOfDay(items, TODAY).map((item) => item.key)).toEqual(["early", "late", "note"]);
  });

  it("gives one dot per category, hollow when only planned", () => {
    const dots = dotsByDay(items);
    expect(dots.get(TODAY)).toEqual([
      { category: "appointment", planned: false },
      { category: "note", planned: false },
    ]);
    expect(dots.get("2026-12-21")).toEqual([
      { category: "stock", planned: true },
      { category: "care", planned: false },
    ]);
  });

  it("says who added an event", () => {
    const names = new Map([["mom", "Maman"], ["x", null]]);
    const by = (authorId: string | null) =>
      authorLabel(event({ id: "1", type: "note", day: TODAY, authorId }), names, "me");
    expect(by("me")).toBe("Ajouté par toi");
    expect(by("mom")).toBe("Ajouté par Maman");
    expect(by("x")).toBeNull();
    expect(by(null)).toBeNull();
  });
});

describe("panel", () => {
  it("starts with nothing chosen", () => {
    expect(newDraft(TODAY)).toMatchObject({ kind: null, care: null, day: TODAY });
    expect(validateDraft(newDraft(TODAY), TODAY)).toBe(AGENDA_MESSAGES.kindMissing);
    expect(validateDraft(draft({ kind: "care" }), TODAY)).toBe(AGENDA_MESSAGES.careChoiceMissing);
  });

  it("checks what each kind needs", () => {
    expect(validateDraft(draft({}), TODAY)).toBe(AGENDA_MESSAGES.timeMissing);
    expect(validateDraft(draft({ time: "14:30", day: "2027-01-05" }), TODAY)).toBeNull();
    expect(validateDraft(draft({ time: "14:30", day: "" }), TODAY)).toBe(AGENDA_MESSAGES.dayMissing);
    expect(validateDraft(draft({ kind: "care", care: "other" }), TODAY)).toBe(AGENDA_MESSAGES.careMissing);
    expect(validateDraft(draft({ kind: "care", care: "nails" }), TODAY)).toBeNull();
    expect(validateDraft(draft({ kind: "care", care: "brushing" }), TODAY)).toBeNull();
    expect(validateDraft(draft({ kind: "care", care: "nails", day: "2026-12-21" }), TODAY)).toBe(
      AGENDA_MESSAGES.dayInFuture,
    );
    expect(validateDraft(draft({ kind: "note", note: "  " }), TODAY)).toBe(AGENDA_MESSAGES.noteMissing);
    expect(validateDraft(draft({ kind: "care", care: "other", title: "a".repeat(81) }), TODAY)).toBe(
      AGENDA_MESSAGES.titleTooLong,
    );
    expect(validateDraft(draft({ kind: "note", note: "a".repeat(2001) }), TODAY)).toBe(AGENDA_MESSAGES.noteTooLong);
  });

  it("reads weights with a comma or a point", () => {
    expect(parseWeight("4,3")).toBe(4.3);
    expect(parseWeight(" 4.25 ")).toBe(4.25);
    expect(parseWeight("4 kilos")).toBeNaN();
    for (const weight of ["", "0", "43", "-4"]) {
      expect(validateDraft(draft({ kind: "weighing", weight }), TODAY)).toBe(AGENDA_MESSAGES.weightInvalid);
    }
    expect(validateDraft(draft({ kind: "weighing", weight: "4,3" }), TODAY)).toBeNull();
  });

  it("saves only the fields of the chosen kind", () => {
    const filled = { title: " Contrôle ", note: " ", weight: "4,3", time: "14:30" };
    expect(draftColumns(draft({ ...filled, purpose: "vaccine" }))).toEqual({
      type: "appointment",
      occurred_at: new Date(2026, 11, 20, 14, 30).toISOString(),
      purpose: "vaccine",
      title: null,
      note: null,
      value: null,
    });
    expect(draftColumns(draft(filled)).title).toBe("Contrôle");
    expect(draftColumns(draft({ ...filled, kind: "weighing", purpose: "vaccine" }))).toEqual({
      type: "weighing",
      occurred_at: new Date(2026, 11, 20, 12).toISOString(),
      purpose: null,
      title: null,
      note: null,
      value: 4.3,
    });
  });

  it("saves nails, brushing and another care", () => {
    const care = (choice: "nails" | "brushing" | "other") =>
      draftColumns(draft({ kind: "care", care: choice, title: " Gouttes ", purpose: "vaccine" }));
    expect(care("nails")).toMatchObject({ type: "nails", title: null, purpose: null });
    expect(care("brushing")).toMatchObject({ type: "care", title: "Brossage", purpose: null });
    expect(care("other")).toMatchObject({ type: "care", title: "Gouttes", purpose: null });
  });

  it("finds the care again when editing", () => {
    expect(draftFrom(event({ id: "n", type: "nails", day: TODAY }))).toMatchObject({ kind: "care", care: "nails" });
    expect(draftFrom(event({ id: "b", type: "care", day: TODAY, title: "Brossage" }))).toMatchObject({
      kind: "care",
      care: "brushing",
      title: "",
    });
    expect(draftFrom(event({ id: "o", type: "care", day: TODAY, title: "Gouttes" }))).toMatchObject({
      kind: "care",
      care: "other",
      title: "Gouttes",
    });
    expect(draftFrom(event({ id: "a", type: "appointment", day: TODAY }))).toMatchObject({ kind: "appointment", care: null });
  });

  it("starts from the event being edited", () => {
    const weighing = event({ id: "w", type: "weighing", day: TODAY, value: 4.3, note: "Avant manger" });
    expect(draftFrom(weighing)).toMatchObject({ kind: "weighing", day: TODAY, weight: "4,3", note: "Avant manger" });
  });
});

import { afterEach, describe, expect, it } from "vitest";
import type { AgendaEvent } from "../../src/lib/agenda";
import {
  allNotes,
  careLabel,
  filterChoices,
  filterHistory,
  formatSince,
  lastWeighing,
  weightCurve,
} from "../../src/lib/careHistory";
import { setLanguage } from "../../src/lib/i18n";

const TODAY = "2026-12-21";

afterEach(() => setLanguage("fr"));

function event(partial: Partial<AgendaEvent> & Pick<AgendaEvent, "id" | "type" | "day">): AgendaEvent {
  return { time: "12:00", title: null, purpose: null, note: null, value: null, nextDate: null, authorId: null, ...partial };
}

const EVENTS = [
  event({ id: "n1", type: "nails", day: "2026-11-01" }),
  event({ id: "n2", type: "nails", day: "2026-12-01" }),
  event({ id: "b1", type: "care", day: "2026-12-10", title: "Brossage" }),
  event({ id: "g1", type: "care", day: "2026-10-05", title: "gouttes" }),
  event({ id: "g2", type: "care", day: "2026-12-15", title: "Gouttes " }),
  event({ id: "a1", type: "care", day: "2026-09-01", title: "Antipuces" }),
  event({ id: "r1", type: "note", day: "2026-12-18", note: "Elle a peu mangé" }),
  event({ id: "v1", type: "vaccine", day: "2026-12-19" }),
  event({ id: "w1", type: "weighing", day: "2026-12-20", value: 4.3 }),
];

describe("filterChoices", () => {
  it("lists Tous, Ongles, Brossage, then the other cares by name, grouped as typed", () => {
    expect(filterChoices(EVENTS).map((choice) => choice.label)).toEqual([
      "Tous",
      "Ongles",
      "Brossage",
      "Antipuces",
      "Gouttes",
    ]);
  });

  it("always offers Ongles and Brossage", () => {
    expect(filterChoices([]).map((choice) => choice.key)).toEqual(["all", "nails", "brushing"]);
  });
});

describe("filterHistory", () => {
  it("shows only cares, most recent first, without notes, vaccines or weighings", () => {
    expect(filterHistory(EVENTS, "all").map((e) => e.id)).toEqual(["g2", "b1", "n2", "n1", "g1", "a1"]);
  });

  it("filters by care", () => {
    expect(filterHistory(EVENTS, "nails").map((e) => e.id)).toEqual(["n2", "n1"]);
    expect(filterHistory(EVENTS, "care:gouttes").map((e) => e.id)).toEqual(["g2", "g1"]);
  });
});

describe("allNotes", () => {
  it("lists the notes, most recent first", () => {
    const older = event({ id: "r0", type: "note", day: "2026-11-02" });
    expect(allNotes([older, ...EVENTS]).map((e) => e.id)).toEqual(["r1", "r0"]);
  });
});

describe("careLabel", () => {
  it("translates nails and brushing, keeps other names as typed", () => {
    setLanguage("tr");
    expect(careLabel(EVENTS[0])).toBe("Tırnaklar");
    expect(careLabel(EVENTS[2])).toBe("Tarama");
    expect(careLabel(EVENTS[4])).toBe("Gouttes");
  });
});

describe("formatSince", () => {
  it("says how long ago, in days, weeks, months then years", () => {
    expect(formatSince(TODAY, TODAY)).toBe("Aujourd’hui");
    expect(formatSince("2026-12-20", TODAY)).toBe("Hier");
    expect(formatSince("2026-12-16", TODAY)).toBe("Il y a 5 jours");
    expect(formatSince("2026-11-30", TODAY)).toBe("Il y a 3 semaines");
    expect(formatSince("2026-10-01", TODAY)).toBe("Il y a 2 mois");
    expect(formatSince("2025-12-01", TODAY)).toBe("Il y a 1 an");
  });

  it("speaks Turkish", () => {
    setLanguage("tr");
    expect(formatSince("2026-11-30", TODAY)).toBe("3 hafta önce");
  });
});

describe("weight", () => {
  const weighings = [
    event({ id: "w0", type: "weighing", day: "2025-11-01", value: 3.9 }),
    event({ id: "w2", type: "weighing", day: "2026-06-01", value: 4.1 }),
    event({ id: "w3", type: "weighing", day: "2026-06-02", value: null }),
    ...EVENTS,
  ];

  it("gives the last weighing", () => {
    expect(lastWeighing(weighings)).toEqual({ day: "2026-12-20", kg: 4.3 });
    expect(lastWeighing([])).toBeNull();
  });

  it("draws the last 12 months, oldest first", () => {
    expect(weightCurve(weighings, TODAY)).toEqual([
      { day: "2026-06-01", kg: 4.1 },
      { day: "2026-12-20", kg: 4.3 },
    ]);
  });
});

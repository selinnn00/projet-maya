import { afterEach, describe, expect, it } from "vitest";
import { buildAgenda, formatDay, type AgendaEvent } from "../../src/lib/agenda";
import { formatGreeting } from "../../src/lib/greeting";
import { formatDue } from "../../src/lib/health";
import { ownerName, readLanguage, setLanguage, t, translated } from "../../src/lib/i18n";
import { outOfStockLabel } from "../../src/lib/shopping";
import { formatStockQuantity } from "../../src/lib/stock";
import { tr } from "../../src/lib/tr";

afterEach(() => setLanguage("fr"));

const placeholders = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort();

describe("tr dictionary", () => {
  it.each(Object.entries(tr))("keeps the placeholders of %s", (french, turkish) => {
    expect(placeholders(turkish)).toEqual(placeholders(french));
  });

  it("has no empty translation", () => {
    for (const [french, turkish] of Object.entries(tr)) expect(turkish.trim(), french).not.toBe("");
  });
});

describe("t", () => {
  it("returns the French text and fills the placeholders", () => {
    expect(t("Ajouté par {name}", { name: "Selin" })).toBe("Ajouté par Selin");
  });

  it("switches to Turkish", () => {
    setLanguage("tr");
    expect(t("Ajouté par {name}", { name: "Selin" })).toBe("Selin ekledi");
    expect(t("Enregistrer")).toBe("Kaydet");
  });
});

describe("translated", () => {
  it("reads each text in the language of the moment", () => {
    const messages = translated({ save: "Enregistrer" });
    expect(messages.save).toBe("Enregistrer");
    setLanguage("tr");
    expect(messages.save).toBe("Kaydet");
  });
});

describe("ownerName", () => {
  it("keeps the name in French", () => {
    expect(ownerName("Maya")).toBe("Maya");
  });

  it("adds the Turkish genitive ending", () => {
    setLanguage("tr");
    expect(ownerName("Maya")).toBe("Maya'nın");
    expect(ownerName("Selin")).toBe("Selin'in");
    expect(ownerName("Pamuk")).toBe("Pamuk'un");
    expect(ownerName("Tekir")).toBe("Tekir'in");
    expect(ownerName("Boncuk")).toBe("Boncuk'un");
    expect(ownerName("Köpük")).toBe("Köpük'ün");
  });
});

describe("readLanguage", () => {
  it("reads the language saved on the account", () => {
    expect(readLanguage({ language: "tr" })).toBe("tr");
    expect(readLanguage({ language: "de" })).toBeNull();
    expect(readLanguage(undefined)).toBeNull();
  });
});

describe("in Turkish", () => {
  it("formats dates, numbers and greetings", () => {
    setLanguage("tr");
    expect(formatDay("2026-12-21")).toBe("21 Aralık Pazartesi");
    expect(formatStockQuantity(1250, "g")).toBe("1,2\u00a0kg");
    expect(formatStockQuantity(2.5, "pouch")).toBe("2\u00a0½ poşet");
    expect(formatDue(3)).toBe("3 gün sonra");
    // No space before the mark in Turkish.
    expect(formatGreeting(new Date(2026, 11, 21, 19, 0), "Selin")).toBe("İyi akşamlar Selin!");
  });

  it("starts a sentence with a capital", () => {
    setLanguage("tr");
    expect(outOfStockLabel("Kuru mama")).toBe("Kuru mama kalmadı");
  });

  it("translates brushing, saved in French in the database", () => {
    setLanguage("tr");
    const brushing: AgendaEvent = {
      id: "b",
      type: "care",
      day: "2026-12-21",
      time: "12:00",
      title: "Brossage",
      purpose: null,
      note: null,
      value: null,
      nextDate: null,
      authorId: null,
    };
    expect(buildAgenda([brushing], [], "2026-12-21")[0].title).toBe("Tarama");
  });
});

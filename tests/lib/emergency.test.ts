import { describe, expect, it } from "vitest";
import {
  addressLines,
  directionsLinks,
  formatAgeLines,
  formatAllergies,
  formatIdentity,
  formatLongDate,
  formatWeight,
  mapAddress,
  telHref,
} from "../../src/lib/emergency";

describe("telHref", () => {
  it("keeps only digits and the leading +", () => {
    expect(telHref("+32 497 64 57 47")).toBe("tel:+32497645747");
    expect(telHref("061/41.67-87")).toBe("tel:061416787");
  });

  it("returns null when there is nothing to dial", () => {
    expect(telHref(null)).toBeNull();
    expect(telHref("")).toBeNull();
    expect(telHref(" - ")).toBeNull();
  });
});

describe("addressLines", () => {
  it("puts each comma-separated part on its own line", () => {
    expect(addressLines("Cabinet SibVet, Chaussée de Bastogne 32C, 6640 Sibret")).toEqual([
      "Cabinet SibVet",
      "Chaussée de Bastogne 32C",
      "6640 Sibret",
    ]);
  });

  it("ignores empty parts", () => {
    expect(addressLines(" Sibret ,, ")).toEqual(["Sibret"]);
  });
});

describe("directionsLinks", () => {
  it("encodes the address for each app", () => {
    const links = directionsLinks("Chaussée de Bastogne 32C, 6640 Sibret");
    const query = "Chauss%C3%A9e%20de%20Bastogne%2032C%2C%206640%20Sibret";
    expect(links.google).toBe(`https://www.google.com/maps/dir/?api=1&destination=${query}`);
    expect(links.waze).toBe(`https://waze.com/ul?q=${query}&navigate=yes`);
    expect(links.apple).toBe(`https://maps.apple.com/?daddr=${query}`);
  });
});

describe("mapAddress", () => {
  it("leaves out the name before the street", () => {
    expect(mapAddress("Cabinet SibVet, Chaussée de Bastogne 32C, 6640 Sibret")).toBe(
      "Chaussée de Bastogne 32C, 6640 Sibret",
    );
  });

  it("keeps an address that starts with the street", () => {
    expect(mapAddress("Chaussée de Bastogne 32C, 6640 Sibret")).toBe("Chaussée de Bastogne 32C, 6640 Sibret");
  });

  it("keeps everything when no part has a number", () => {
    expect(mapAddress("Cabinet SibVet, Sibret")).toBe("Cabinet SibVet, Sibret");
  });

  it("is what the map links search for", () => {
    expect(directionsLinks("Cabinet SibVet, 6640 Sibret").waze).toBe("https://waze.com/ul?q=6640%20Sibret&navigate=yes");
  });
});

describe("formatWeight", () => {
  it("uses a French decimal comma", () => {
    expect(formatWeight(3.6)).toBe("3,6\u00a0kg");
    expect(formatWeight(4)).toBe("4\u00a0kg");
  });
});

describe("formatLongDate", () => {
  it("formats a calendar date string without shifting the day", () => {
    expect(formatLongDate("2025-08-12")).toBe("12 août 2025");
  });

  it("formats a Date", () => {
    expect(formatLongDate(new Date(2026, 11, 12, 12, 0))).toBe("12 décembre 2026");
  });
});

describe("formatAgeLines", () => {
  it("splits the age and the birth date", () => {
    expect(formatAgeLines("2025-08-12", new Date(2026, 11, 17))).toEqual({
      age: "1 an",
      born: "née le 12 août 2025",
    });
  });

  it("returns null without a birth date", () => {
    expect(formatAgeLines(null, new Date(2026, 11, 17))).toBeNull();
  });
});

describe("formatIdentity", () => {
  it("joins what is filled in", () => {
    expect(formatIdentity(true, true)).toBe("Stérilisée · Pucée");
    expect(formatIdentity(false, null)).toBe("Non stérilisée");
    expect(formatIdentity(null, false)).toBe("Non pucée");
  });

  it("returns null when nothing is known", () => {
    expect(formatIdentity(null, null)).toBeNull();
  });
});

describe("formatAllergies", () => {
  it("says none are known when empty", () => {
    expect(formatAllergies(null)).toBe("Aucune allergie connue");
    expect(formatAllergies("  ")).toBe("Aucune allergie connue");
  });

  it("keeps what was written", () => {
    expect(formatAllergies(" Poulet ")).toBe("Poulet");
  });
});

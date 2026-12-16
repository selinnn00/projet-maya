import { describe, expect, it } from "vitest";
import { ILLUSTRATION_SLOTS, getSlotAt, isInSlot } from "../../src/lib/illustration";

/** Builds a local date at the given time (the day itself does not matter). */
function at(time: string): Date {
  const [hours, minutes] = time.split(":").map(Number);
  return new Date(2026, 11, 16, hours, minutes);
}

describe("getSlotAt", () => {
  it.each([
    ["06:59", "/maya/nuit.svg"],
    ["07:00", "/maya/reveil.svg"],
    ["08:59", "/maya/reveil.svg"],
    ["09:00", "/maya/sieste_dos.svg"],
    ["12:00", "/maya/forme.svg"],
    ["14:00", "/maya/sieste_panier.svg"],
    ["18:00", "/maya/grognon.svg"],
    ["19:00", "/maya/sieste_soir.svg"],
    ["21:59", "/maya/sieste_soir.svg"],
    ["22:00", "/maya/active_nuit.svg"],
  ])("at %s shows %s", (time, image) => {
    expect(getSlotAt(at(time)).image).toBe(image);
  });

  it.each([
    ["23:00", "/maya/active_nuit.svg"],
    ["00:00", "/maya/active_nuit.svg"],
    ["00:30", "/maya/active_nuit.svg"],
    ["01:29", "/maya/active_nuit.svg"],
    ["01:30", "/maya/nuit.svg"],
  ])("handles the slot crossing midnight: at %s shows %s", (time, image) => {
    expect(getSlotAt(at(time)).image).toBe(image);
  });
});

describe("ILLUSTRATION_SLOTS", () => {
  it("covers every minute of the day exactly once", () => {
    for (let minute = 0; minute < 24 * 60; minute++) {
      const matches = ILLUSTRATION_SLOTS.filter((slot) => isInSlot(minute, slot));
      expect(matches, `minute ${minute}`).toHaveLength(1);
    }
  });
});

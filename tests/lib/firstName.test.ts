import { describe, expect, it } from "vitest";
import { FIRST_NAME_MAX_LENGTH, normalizeFirstName, readFirstName } from "../../src/lib/firstName";

describe("normalizeFirstName", () => {
  it.each([
    ["Selin", "Selin"],
    ["  Selin  ", "Selin"],
    ["Marie   Claire", "Marie Claire"],
    ["Maman 💕", "Maman 💕"],
  ])("cleans %j into %j", (input, expected) => {
    expect(normalizeFirstName(input)).toBe(expected);
  });

  it.each(["", "   ", "\n\t"])("returns null for blank input %j", (input) => {
    expect(normalizeFirstName(input)).toBeNull();
  });

  it("caps the length without cutting an emoji", () => {
    const result = normalizeFirstName("a".repeat(29) + "💕💕");
    expect(Array.from(result ?? "")).toHaveLength(FIRST_NAME_MAX_LENGTH);
    expect(result?.endsWith("💕")).toBe(true);
  });
});

describe("readFirstName", () => {
  it("reads first_name from metadata", () => {
    expect(readFirstName({ first_name: " Selin " })).toBe("Selin");
  });

  it.each([undefined, {}, { first_name: "" }, { first_name: 42 }])("returns null for %j", (metadata) => {
    expect(readFirstName(metadata)).toBeNull();
  });
});

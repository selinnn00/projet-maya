import { beforeEach, describe, expect, it } from "vitest";
import { CACHE_KEYS, clearCache, forgetCache, readCache, writeCache } from "../../src/lib/cache";

describe("cache", () => {
  beforeEach(() => clearCache());

  it("returns undefined before anything is saved", () => {
    expect(readCache("my-cat")).toBeUndefined();
  });

  it("returns the last saved value", () => {
    writeCache("my-cat", { name: "Maya" });
    writeCache("my-cat", { name: "Maya", age: 1 });
    expect(readCache("my-cat")).toEqual({ name: "Maya", age: 1 });
  });

  it("keeps null as a real value (not a member of any cat)", () => {
    writeCache("my-cat", null);
    expect(readCache("my-cat")).toBeNull();
  });

  it("forgets only the keys with a given prefix", () => {
    writeCache("meals:cat-1:100", []);
    writeCache("meals:cat-1:200", []);
    writeCache("my-cat", { name: "Maya" });
    forgetCache("meals:");
    expect(readCache("meals:cat-1:100")).toBeUndefined();
    expect(readCache("meals:cat-1:200")).toBeUndefined();
    expect(readCache("my-cat")).toEqual({ name: "Maya" });
  });

  it("forgets everything when cleared", () => {
    writeCache("my-cat", { name: "Maya" });
    clearCache();
    expect(readCache("my-cat")).toBeUndefined();
  });
});

describe("CACHE_KEYS.todayMeals", () => {
  it("changes with the cat and the day", () => {
    expect(CACHE_KEYS.todayMeals("cat-1", 100)).toBe("meals:cat-1:100");
    expect(CACHE_KEYS.todayMeals("cat-1", 200)).not.toBe(CACHE_KEYS.todayMeals("cat-1", 100));
  });
});

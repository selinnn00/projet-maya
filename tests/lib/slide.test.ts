import { describe, expect, it } from "vitest";
import { clampOffset, isSlideComplete, slideProgress } from "../../src/lib/slide";

describe("clampOffset", () => {
  it("stays inside the track", () => {
    expect(clampOffset(-20, 200)).toBe(0);
    expect(clampOffset(120, 200)).toBe(120);
    expect(clampOffset(260, 200)).toBe(200);
  });

  it("handles a track not measured yet", () => {
    expect(clampOffset(50, 0)).toBe(0);
  });
});

describe("slideProgress", () => {
  it("goes from 0 to 1", () => {
    expect(slideProgress(0, 200)).toBe(0);
    expect(slideProgress(100, 200)).toBe(0.5);
    expect(slideProgress(300, 200)).toBe(1);
    expect(slideProgress(10, 0)).toBe(0);
  });
});

describe("isSlideComplete", () => {
  it("triggers only near the end of the track", () => {
    expect(isSlideComplete(170, 200)).toBe(false);
    expect(isSlideComplete(180, 200)).toBe(true);
    expect(isSlideComplete(200, 200)).toBe(true);
  });

  it("never triggers on an unmeasured track", () => {
    expect(isSlideComplete(0, 0)).toBe(false);
  });
});

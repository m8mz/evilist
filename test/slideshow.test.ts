import { describe, expect, it } from "vitest";
import { clampIndex, nearestIndex, tiltFor } from "../src/scripts/slideshow";

describe("clampIndex", () => {
  it("stops at both ends", () => {
    expect(clampIndex(-1, 7)).toBe(0);
    expect(clampIndex(3, 7)).toBe(3);
    expect(clampIndex(7, 7)).toBe(6);
  });
});

describe("nearestIndex", () => {
  const rests = [0, 1000, 2000];
  it("picks the card closest to where the row rests", () => {
    expect(nearestIndex(rests, 0)).toBe(0);
    expect(nearestIndex(rests, 499)).toBe(0);
    expect(nearestIndex(rests, 501)).toBe(1);
    expect(nearestIndex(rests, 1990)).toBe(2);
  });
  it("copes with rubber-band overscroll past either end", () => {
    expect(nearestIndex(rests, -80)).toBe(0);
    expect(nearestIndex(rests, 2300)).toBe(2);
  });
});

describe("tiltFor", () => {
  it("is flat at the centre and slight at the corners", () => {
    expect(tiltFor(0.5, 0.5).ry).toBeCloseTo(0);
    expect(tiltFor(0.5, 0.5).rx).toBeCloseTo(0);
    expect(tiltFor(1, 0)).toEqual({ rx: 2, ry: 2.5 });
  });
});

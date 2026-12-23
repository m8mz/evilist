import { describe, expect, it } from "vitest";
import { CLEAR, layoutSites, phaseAt, RECOVERY } from "../src/data/sites";

describe("the hero's websites", () => {
  const wide = { x: 180, y: 120, w: 570, h: 610 };
  const narrow = { x: 18, y: 60, w: 354, h: 560 };
  const mean = (list: number[]) => list.reduce((a, b) => a + b, 0) / list.length;

  it("washes in from the left when there is room beside the copy", () => {
    const sites = layoutSites(795, 762, wide);
    expect(sites.length).toBeGreaterThan(100);
    for (const s of sites) expect(s.x + s.w).toBeLessThanOrEqual(wide.x - CLEAR);
    const near = sites.filter((s) => s.x > 100).map((s) => s.strength);
    const far = sites.filter((s) => s.x < 50).map((s) => s.strength);
    expect(mean(far)).toBeGreaterThan(2 * mean(near));
  });

  it("rises from the bottom when there is not", () => {
    const sites = layoutSites(390, 720, narrow);
    expect(sites.length).toBeGreaterThan(20);
    for (const s of sites) {
      expect(s.y).toBeGreaterThanOrEqual(narrow.y + narrow.h + CLEAR);
      expect(s.y + s.h).toBeLessThanOrEqual(720);
    }
    const bottom = Math.max(...sites.map((s) => s.y));
    const top = Math.min(...sites.map((s) => s.y));
    const row = (y: number) => mean(sites.filter((s) => s.y === y).map((s) => s.strength));
    expect(row(bottom)).toBeGreaterThan(2 * row(top));
  });

  it("goes down, comes back, and ends up as it was", () => {
    expect([-1, 0, 900, RECOVERY].map(phaseAt)).toEqual(["up", "down", "back", "up"]);
  });
});

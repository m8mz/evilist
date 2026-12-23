import { describe, expect, it } from "vitest";
import { CLEAR, layoutSites, phaseAt, RECOVERY } from "../src/data/sites";

describe("the hero's websites", () => {
  const copy = { x: 180, y: 150, w: 560, h: 480 };
  const sites = layoutSites(795, 762, [copy]);

  it("draws hundreds, as the headline says", () => {
    expect(sites.length).toBeGreaterThan(200);
  });

  it("keeps them inside the pane and clear of the copy", () => {
    for (const s of sites) {
      expect(s.x).toBeGreaterThanOrEqual(0);
      expect(s.x + s.w).toBeLessThanOrEqual(795);
      expect(s.y + s.h).toBeLessThanOrEqual(762);
      const apart =
        s.x + s.w <= copy.x - CLEAR.x ||
        s.x >= copy.x + copy.w + CLEAR.x ||
        s.y + s.h <= copy.y - CLEAR.y ||
        s.y >= copy.y + copy.h + CLEAR.y;
      expect(apart).toBe(true);
    }
  });

  it("goes down, comes back, and ends up as it was", () => {
    expect([-1, 0, 900, RECOVERY].map(phaseAt)).toEqual(["up", "down", "back", "up"]);
  });
});

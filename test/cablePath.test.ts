import { describe, expect, it } from "vitest";
import { buildRoute, isRight, lengthAtY, pieces, pointAt } from "../src/scripts/cable-path";

const stops = [800, 1700, 2700, 3600, 4500].map((top) => ({ top, port: top + 90 }));
const opts = { left: 70, right: 1370, start: 700, loop: 16 };
const route = buildRoute(stops, opts);

describe("page cable route", () => {
  it("starts in the hero and ends at the last section's port", () => {
    expect(route.points[0]).toEqual({ x: 70, y: 700 });
    expect(route.points.at(-1)!.y).toBeCloseTo(4590);
    expect(route.ports.at(-1)).toBe(route.lengths.at(-1));
  });

  it("passes every port on its section's side", () => {
    stops.forEach((stop, i) => {
      const at = pointAt(route, route.ports[i]!);
      expect(at.x).toBeCloseTo(isRight(i) ? 1370 : 70);
      expect(at.y).toBeCloseTo(stop.port);
    });
  });

  it("stays in one piece and between its edges", () => {
    route.points.slice(1).forEach((p, i) => {
      const before = route.points[i]!;
      expect(Math.hypot(p.x - before.x, p.y - before.y)).toBeLessThan(10);
      expect(p.x).toBeGreaterThanOrEqual(69.9);
      expect(p.x).toBeLessThanOrEqual(1370.1);
    });
  });

  it("crosses along a section's top rule, where there is no content", () => {
    const crossing = route.points.filter((p) => p.x > 200 && p.x < 1200);
    expect(crossing.length).toBeGreaterThan(0);
    for (const p of crossing) expect(stops.some((s) => Math.abs(s.top - p.y) < 0.01)).toBe(true);
  });

  it("lights further along the further the page has scrolled", () => {
    const reached = [0, 750, 900, 2000, 3000, 9999].map((y) => lengthAtY(route, y));
    expect(reached[0]).toBe(0);
    expect(reached).toEqual([...reached].sort((a, b) => a - b));
    expect(reached.at(-1)).toBe(route.lengths.at(-1));
  });

  it("cuts into pieces that cover the whole cable", () => {
    const cut = pieces(route, 48);
    expect(cut.at(-1)!.end).toBe(route.lengths.at(-1));
    expect(cut.length).toBeLessThan(route.lengths.at(-1)! / 48 + 1);
  });
});

import { describe, expect, it } from "vitest";
import {
  buildRoute,
  isRight,
  leftOf,
  lengthAtY,
  pieces,
  pointAt,
  tailAt,
} from "../src/scripts/cable-path";

const stops = [800, 1700, 2700, 3600, 4500].map((top) => ({ top, port: top + 90 }));
const opts = { left: 70, right: 1370, end: 5300, corner: 50, loop: 16 };
const route = buildRoute(stops, opts);

describe("page cable route", () => {
  it("comes in from the left at the first section and ends in a socket above the footer", () => {
    expect(route.points[0]).toEqual({ x: -50, y: 800 });
    expect(route.points.at(-1)!.y).toBeCloseTo(5300);
    expect(route.ports).toHaveLength(stops.length + 1);
    expect(route.ports.at(-1)).toBe(route.lengths.at(-1));
  });

  it("passes every port on its section's side", () => {
    stops.forEach((stop, i) => {
      const at = pointAt(route, route.ports[i]!);
      expect(at.x).toBeCloseTo(isRight(i) ? 1370 : 70);
      expect(at.y).toBeCloseTo(stop.port);
    });
  });

  it("stays in one piece and never past the right edge", () => {
    route.points.slice(1).forEach((p, i) => {
      const before = route.points[i]!;
      expect(Math.hypot(p.x - before.x, p.y - before.y)).toBeLessThan(10);
      expect(p.x).toBeLessThanOrEqual(1370.1);
    });
  });

  it("crosses only along the tops of sections and above the footer", () => {
    const lines = [...stops.map((s) => s.top), 5300];
    const crossing = route.points.filter((p) => p.x > 200 && p.x < 1200);
    const used = new Set(crossing.map((p) => Math.round(p.y)));
    expect([...used]).toEqual(lines.slice(1));
  });

  it("splits the page into two colours that each run on into the next section", () => {
    // Even-odd test of a point against the outline.
    const outline = [...leftOf(route, 1440, 5332).matchAll(/([-\d.]+) ([-\d.]+)/g)].map(
      (m) => [Number(m[1]), Number(m[2])] as const,
    );
    const carbon = (x: number, y: number) =>
      outline.reduce((inside, [ax, ay], i) => {
        const [bx, by] = outline[(i + 1) % outline.length]!;
        const hit = ay > y !== by > y && x < ax + ((y - ay) * (bx - ax)) / (by - ay);
        return hit ? !inside : inside;
      }, false);
    stops.forEach((stop, i) => {
      for (const y of [stop.top + 200, stop.top + 450, stop.top + 700]) {
        expect(carbon(720, y), `section ${i}`).toBe(isRight(i));
        expect(carbon(20, y), "the left edge is always carbon").toBe(true);
        expect(carbon(1420, y), "the right edge is always void").toBe(false);
      }
    });
    expect(carbon(720, 700)).toBe(false); // the hero
    expect(carbon(720, 5320)).toBe(true); // the footer's colour, above it
  });

  it("lights further along the further the page has scrolled", () => {
    const reached = [0, 750, 900, 2000, 3000, 9999].map((y) => lengthAtY(route, y));
    expect(reached[0]).toBe(0);
    expect(reached).toEqual([...reached].sort((a, b) => a - b));
    expect(reached.at(-1)).toBe(route.lengths.at(-1));
  });

  it("keeps the light's tail on the cable, round every turn and loop, both ways", () => {
    // How far a point is from the nearest stretch of cable.
    const off = (x: number, y: number) =>
      Math.min(
        ...route.points.slice(1).map((b, i) => {
          const a = route.points[i]!;
          const [dx, dy] = [b.x - a.x, b.y - a.y];
          const t = ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy);
          const k = Math.min(1, Math.max(0, t));
          return Math.hypot(x - a.x - k * dx, y - a.y - k * dy);
        }),
      );
    for (let at = 0; at <= route.lengths.at(-1)!; at += 97) {
      for (const length of [110, -110]) {
        for (const link of tailAt(route, at, length, 14)) {
          const a = (link.angle * Math.PI) / 180;
          for (const k of [0.5, 1]) {
            const d = link.length * k;
            expect(off(link.x + d * Math.cos(a), link.y + d * Math.sin(a))).toBeLessThan(1);
          }
        }
      }
    }
  });

  it("cuts into pieces that cover the whole cable", () => {
    const cut = pieces(route, 48);
    expect(cut.at(-1)!.end).toBe(route.lengths.at(-1));
    expect(cut.length).toBeLessThan(route.lengths.at(-1)! / 48 + 1);
  });
});

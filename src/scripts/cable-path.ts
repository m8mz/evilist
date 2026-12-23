// The page cable's geometry: pure, so it can be tested without a browser. The cable comes in
// from the left at the first section, then crosses from edge to edge along every section's top. The
// sections alternate carbon and void, and the cable is the line between them: everything to its
// left is carbon, everything to its right void, so neither ever ends in a box.
export interface Point {
  x: number;
  y: number;
}

export interface Stop {
  /** The section's top edge, in page coordinates. */
  top: number;
  /** Where the section's port sits. */
  port: number;
}

export interface Route {
  /** Points a few pixels apart, from the hero to the last port. */
  points: Point[];
  /** Distance along the cable at each point. */
  lengths: number[];
  /** Distance along the cable at each stop's port, then at the socket where it ends. */
  ports: number[];
  /** The cable without its slack loops: the line between the two colours. */
  border: Point[];
}

export interface RouteOptions {
  left: number;
  right: number;
  /** Where the last crossing runs, just above the footer. */
  end: number;
  /** Radius of the turns. */
  corner: number;
  /** Radius of the slack loop on long runs; 0 for none. */
  loop: number;
}

const STEP = 6;

/** Down the left of the void sections and the right of the carbon ones. */
export const isRight = (stop: number): boolean => stop % 2 === 1;

export function buildRoute(stops: readonly Stop[], opts: RouteOptions): Route {
  const r = opts.corner;
  const first = stops[0]!.top;
  const points: Point[] = [{ x: -r, y: first }];
  const border: Point[] = [points[0]!];
  let looping = false;
  const lengths = [0];
  const ports: number[] = [];

  const add = (x: number, y: number) => {
    const last = points.at(-1)!;
    const distance = Math.hypot(x - last.x, y - last.y);
    if (distance === 0) return;
    points.push({ x, y });
    if (!looping) border.push({ x, y });
    lengths.push(lengths.at(-1)! + distance);
  };
  const line = (x: number, y: number) => {
    const from = points.at(-1)!;
    const steps = Math.max(1, Math.ceil(Math.hypot(x - from.x, y - from.y) / STEP));
    for (let i = 1; i <= steps; i++) {
      add(from.x + ((x - from.x) * i) / steps, from.y + ((y - from.y) * i) / steps);
    }
  };
  const arc = (cx: number, cy: number, r: number, from: number, to: number) => {
    const steps = Math.max(4, Math.ceil((Math.abs(to - from) * r) / STEP));
    for (let i = 1; i <= steps; i++) {
      const a = from + ((to - from) * i) / steps;
      add(cx + r * Math.cos(a), cy + r * Math.sin(a));
    }
  };
  /** Straight down to `y`, with a loop of slack halfway when there is room for one. */
  const down = (y: number, inward: 1 | -1) => {
    const { x, y: from } = points.at(-1)!;
    const slack = opts.loop;
    if (slack > 0 && y - from > 320) {
      line(x, (from + y) / 2);
      looping = true;
      if (inward === 1) arc(x + slack, (from + y) / 2, slack, Math.PI, -Math.PI);
      else arc(x - slack, (from + y) / 2, slack, 0, 2 * Math.PI);
      looping = false;
    }
    line(x, y);
  };

  /** From one edge towards the other along `y`, stopping where the next turn would start. */
  const cross = (x: number, y: number) => {
    const from = points.at(-1)!;
    const dir = x > from.x ? 1 : -1;
    down(y - r, dir);
    arc(from.x + dir * r, y - r, r, dir === 1 ? Math.PI : 0, Math.PI / 2);
    line(x - dir * r, y);
  };

  stops.forEach((stop, i) => {
    const x = isRight(i) ? opts.right : opts.left;
    const dir = x > points.at(-1)!.x ? 1 : -1;
    if (i === 0) line(x - r, first);
    else cross(x, stop.top);
    arc(x - dir * r, stop.top + r, r, -Math.PI / 2, dir === 1 ? 0 : -Math.PI);
    line(x, stop.port);
    ports.push(lengths.at(-1)!);
  });
  cross(isRight(stops.length) ? opts.right : opts.left, opts.end);
  ports.push(lengths.at(-1)!);

  return { points, lengths, ports, border };
}

/** How far along the cable the light is once it has come down to page height `y`. */
export function lengthAtY(route: Route, y: number): number {
  let reached = 0;
  for (let i = 0; i < route.points.length; i++) {
    // The first point below `y` stops the light: a loop doubles back, but never goes round twice.
    if (route.points[i]!.y > y) break;
    reached = route.lengths[i]!;
  }
  return reached;
}

/** The point at a distance along the cable, and the direction it runs there, in degrees. */
export function pointAt(route: Route, length: number): Point & { angle: number } {
  const { points, lengths } = route;
  let low = 0;
  let high = lengths.length - 1;
  while (high - low > 1) {
    const mid = (low + high) >> 1;
    if (lengths[mid]! <= length) low = mid;
    else high = mid;
  }
  const a = points[low]!;
  const b = points[high]!;
  const span = lengths[high]! - lengths[low]! || 1;
  const t = Math.min(1, Math.max(0, (length - lengths[low]!) / span));
  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
    angle: (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI,
  };
}

export interface Link extends Point {
  angle: number;
  length: number;
}

/**
 * The light's tail as short links laid end to end along the cable, nearest the light first, so it
 * bends round every turn. A negative `length` trails ahead of the light, for scrolling back up.
 */
export function tailAt(route: Route, at: number, length: number, count: number): Link[] {
  const total = route.lengths.at(-1)!;
  const on = (distance: number) => pointAt(route, Math.min(total, Math.max(0, distance)));
  return Array.from({ length: count }, (_, i) => {
    const from = on(at - (length * i) / count);
    const to = on(at - (length * (i + 1)) / count);
    return {
      x: from.x,
      y: from.y,
      angle: (Math.atan2(to.y - from.y, to.x - from.x) * 180) / Math.PI,
      length: Math.hypot(to.x - from.x, to.y - from.y),
    };
  });
}

export const toPath = (points: readonly Point[]): string =>
  points.map((p, i) => `${i ? "L" : "M"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join("");

/** Everything to the cable's left, down to the bottom of the page. */
export const leftOf = (route: Route, width: number, height: number): string =>
  `${toPath(route.border)}L${width} ${route.border.at(-1)!.y}L${width} ${height}L0 ${height}Z`;

/** The cable cut into short pieces, each with the distance at which the light has filled it. */
export function pieces(route: Route, size: number): { d: string; end: number }[] {
  const out: { d: string; end: number }[] = [];
  let first = 0;
  for (let i = 1; i < route.points.length; i++) {
    const last = i === route.points.length - 1;
    if (route.lengths[i]! - route.lengths[first]! < size && !last) continue;
    out.push({ d: toPath(route.points.slice(first, i + 1)), end: route.lengths[i]! });
    first = i;
  }
  return out;
}

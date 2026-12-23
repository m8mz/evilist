// Lights the hero's web. The node nearest the cursor lights with its links, the next hop follows,
// and topics from a shuffled deck come up on it and around it. Meanwhile, and always on touch
// screens, random nodes across the pane pulse with topics of their own. Reduced motion: no pulses;
// the global rule makes the fades instant.
//
// Only nodes the visitor can see take part: inside the visible part of the pane and clear of the
// portrait. A topic goes on the side of its dot away from the portrait if it fits there, else the
// other side, never over another topic. Geometry is read when it's used, so a resize or a scroll
// never leaves it stale.
import { inView } from "motion";
import { NETWORK, TOPICS } from "../data/network";
import {
  createDeck,
  dotsPath,
  isDotVisible,
  labelSide,
  layoutNetwork,
  lightingFor,
  linesPath,
  nearestNode,
  overlaps,
  visibleBox,
  type Box,
  type Point,
} from "./network";

const SVG = "http://www.w3.org/2000/svg";
const REACH_PX = 90;
/** The cursor has to leave a node by this much before another takes over, so it never flickers. */
const HOLD_PX = 38;
const PULSE_EVERY_MS = 650;
const PULSE_HOLD_MS = 2600;
const MAX_PULSES = 5;
/** Visible nodes per pulse: a sliver of web beside the portrait gets fewer. */
const NODES_PER_PULSE = 25;
/** Pulses keep this far from the cursor's node and from each other. */
const APART_PX = 130;
const FADE_MS = 650;
/** Topics around the cursor's node, besides its own. */
const AROUND = 3;
/** Between a dot and its label. */
const LABEL_GAP = 10;
/** JetBrains Mono at 14px: every character is 0.6em wide. */
const CHAR_PX = 8.4;
const LABEL_PX = 20;

/** A mouse or a pen drives the network; a finger only scrolls the page. */
export const tracksPointer = (pointerType: string): boolean => pointerType !== "touch";

/** Nothing covers the network: no dot is inside it, no label overlaps it. */
const NOWHERE: Box = { left: -Infinity, top: -Infinity, right: -Infinity, bottom: -Infinity };

interface Geometry {
  ctm: DOMMatrix;
  pane: Box;
  portrait: Box;
}

interface Source {
  el: SVGGElement;
  /** Its labels, relative to the pane, so scrolling doesn't move them. */
  labels: (Box & { topic: string })[];
}

const shuffled = <T>(list: readonly T[]): T[] =>
  list
    .map((item) => [Math.random(), item] as const)
    .sort((a, b) => a[0] - b[0])
    .map(([, item]) => item);

export function initStackNetwork(hero: HTMLElement): void {
  const svg = hero.querySelector<SVGSVGElement>("[data-network]");
  const layer = svg?.querySelector<SVGGElement>("[data-net-sources]");
  if (!svg || !layer) return;
  const portraitEl = hero.querySelector<HTMLElement>(".hero__portrait");
  const network = layoutNetwork(NETWORK);
  const deck = createDeck(TOPICS);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Labels render at 14px on screen whatever the SVG's scale (StackNetwork.astro divides by it).
  const setScale = () => {
    const ctm = svg.getScreenCTM();
    if (ctm && ctm.a > 0) svg.style.setProperty("--net-scale", String(ctm.a));
  };
  setScale();
  new ResizeObserver(setScale).observe(svg);

  const geometry = (): Geometry | null => {
    const ctm = svg.getScreenCTM();
    if (!ctm) return null;
    return {
      ctm,
      pane: visibleBox(svg.getBoundingClientRect(), window.innerWidth, window.innerHeight),
      portrait: portraitEl?.getBoundingClientRect() ?? NOWHERE,
    };
  };
  const dotOf = (id: number, { ctm }: Geometry): Point => {
    const n = network.nodes[id]!;
    return { x: n.x * ctm.a + ctm.e, y: n.y * ctm.d + ctm.f };
  };
  const visible = (id: number, g: Geometry) => isDotVisible(dotOf(id, g), g.pane, g.portrait);
  const gapBetween = (a: number, b: number, g: Geometry) => {
    const [p, q] = [dotOf(a, g), dotOf(b, g)];
    return Math.hypot(p.x - q.x, p.y - q.y);
  };

  const active = new Map<number, Source>();
  let pointed: number | null = null;

  const make = (name: string, className: string, attrs: Record<string, string>) => {
    const el = document.createElementNS(SVG, name);
    el.setAttribute("class", className);
    for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, value);
    return el;
  };
  const links = (className: string, keys: readonly string[]) =>
    make("path", className, {
      d: linesPath(
        network,
        keys.map((key) => key.split("-").map(Number) as [number, number]),
      ),
      "vector-effect": "non-scaling-stroke",
    });
  const dots = (className: string, ids: readonly number[], width: number) =>
    make("path", className, {
      d: dotsPath(ids.map((id) => network.nodes[id]!)),
      "stroke-width": String(width),
    });

  /** Deals a topic beside a node, if one fits there clear of every other label. */
  const label = (id: number, source: Source, g: Geometry, main: boolean) => {
    const dot = dotOf(id, g);
    const taken = [...active.values(), source].flatMap((s) => s.labels);
    let placed: { side: "start" | "end"; box: Box } | null = null;
    // A tight spot fits only the shortest topics. The main one may come round again there; the
    // ones around it must be new, or the same short word would keep filling every gap.
    const topic = deck.draw((text) => {
      if (taken.some((other) => other.topic === text)) return false;
      const width = text.length * CHAR_PX;
      const side = labelSide(dot, width, LABEL_PX, g.pane, g.portrait, LABEL_GAP);
      if (!side) return false;
      const left = (side === "start" ? dot.x + LABEL_GAP : dot.x - LABEL_GAP - width) - g.ctm.e;
      const top = dot.y - LABEL_PX / 2 - g.ctm.f;
      const box = { left, top, right: left + width, bottom: top + LABEL_PX };
      const roomy = { left: left - 8, top: top - 4, right: box.right + 8, bottom: box.bottom + 4 };
      if (taken.some((other) => overlaps(roomy, other))) return false;
      placed = { side, box };
      return true;
    }, main);
    if (!topic || !placed) return false;
    const { side, box } = placed as { side: "start" | "end"; box: Box };
    const n = network.nodes[id]!;
    const gap = LABEL_GAP / g.ctm.a;
    const text = make("text", main ? "net__label net__label--main" : "net__label", {
      x: String(side === "start" ? n.x + gap : n.x - gap),
      y: String(n.y),
      "text-anchor": side,
    });
    text.textContent = topic;
    source.el.append(text);
    source.labels.push({ ...box, topic });
    return true;
  };

  const drop = (id: number) => {
    const source = active.get(id);
    if (!source) return;
    active.delete(id);
    source.el.classList.remove("is-on");
    window.setTimeout(() => source.el.remove(), reduced ? 0 : FADE_MS);
  };

  const light = (id: number, g: Geometry, around: number) => {
    const lighting = lightingFor(network, id);
    const el = make("g", "net__source", { "data-net-source": String(id) }) as SVGGElement;
    el.append(
      links("net__echo net__glow-links", lighting.echoEdges),
      dots("net__echo net__glow-dots", lighting.echo, 4),
      links("net__glow-links", lighting.litEdges),
      dots("net__glow-dots", lighting.lit.slice(1), 5),
      dots("net__glow-dots", [id], 9),
    );
    const source: Source = { el, labels: [] };
    label(id, source, g, true);
    let more = around;
    for (const near of shuffled([...lighting.lit.slice(1), ...lighting.echo])) {
      if (more === 0) break;
      if (visible(near, g) && label(near, source, g, false)) more--;
    }
    active.set(id, source);
    layer.append(el);
    el.getBoundingClientRect(); // so the fade starts from nothing
    el.classList.add("is-on");
  };

  const leave = () => {
    if (pointed !== null) drop(pointed);
    pointed = null;
  };

  let frame = 0;
  hero.addEventListener("pointermove", (event) => {
    if (!tracksPointer(event.pointerType)) return;
    const { clientX, clientY } = event;
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      const g = geometry();
      if (!g) return;
      if (pointed !== null && visible(pointed, g)) {
        const dot = dotOf(pointed, g);
        if (Math.hypot(dot.x - clientX, dot.y - clientY) < HOLD_PX) return;
      }
      const x = (clientX - g.ctm.e) / g.ctm.a;
      const y = (clientY - g.ctm.f) / g.ctm.d;
      const hit = nearestNode(network, x, y, REACH_PX / g.ctm.a, (id) => visible(id, g));
      if (hit === pointed) return;
      leave();
      if (hit === null) return;
      // The cursor's own topics come first: pulses in its way go out.
      for (const id of [...active.keys()]) if (gapBetween(id, hit, g) < APART_PX) drop(id);
      light(hit, g, AROUND);
      pointed = hit;
    });
  });
  hero.addEventListener("pointerleave", () => {
    cancelAnimationFrame(frame);
    leave();
  });

  if (reduced) return;
  inView(hero, () => {
    const timer = window.setInterval(() => {
      if (document.hidden) return;
      const g = geometry();
      if (!g) return;
      const seen = network.nodes.filter((n) => visible(n.id, g)).map((n) => n.id);
      const room = Math.min(MAX_PULSES, Math.ceil(seen.length / NODES_PER_PULSE));
      if (active.size - (pointed === null ? 0 : 1) >= room) return;
      const free = seen.filter((id) =>
        [...active.keys()].every((other) => gapBetween(id, other, g) >= APART_PX),
      );
      // Where topics fit at all (not beside a phone's portrait), pulse only where one does.
      const wordy = free.filter((id) =>
        labelSide(dotOf(id, g), 9 * CHAR_PX, LABEL_PX, g.pane, g.portrait, LABEL_GAP),
      );
      const from = wordy.length ? wordy : free;
      const pick = from[Math.floor(Math.random() * from.length)];
      if (pick === undefined) return;
      light(pick, g, 0);
      const pulse = active.get(pick);
      window.setTimeout(() => {
        if (active.get(pick) === pulse) drop(pick);
      }, PULSE_HOLD_MS);
    }, PULSE_EVERY_MS);
    return () => {
      window.clearInterval(timer);
      pointed = null;
      for (const id of [...active.keys()]) drop(id);
    };
  });
}

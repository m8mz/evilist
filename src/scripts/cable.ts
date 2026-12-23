// Draws the page cable (Cable.astro) around the sections as they are laid out, and lights it as the
// page scrolls. Only opacity and transforms change while scrolling; the page's scroll is never held.
import {
  buildRoute,
  leftOf,
  lengthAtY,
  pieces,
  pointAt,
  tailAt,
  toPath,
  type Route,
} from "./cable-path";

const SVG = "http://www.w3.org/2000/svg";
const PIECE = 48;
/** Pixels per millisecond. */
const SLOWEST = 0.4;
/** The light's tail: links short enough to follow the tightest turn, longer the faster it goes. */
const TAIL_LINKS = 14;
const TAIL_MAX = 110;
const TAIL_PER_SPEED = 38;
/** How far above the footer the last crossing runs: the footer's colour rises to meet it. */
const END_GAP = 32;

const svgEl = (name: string, attrs: Record<string, string>): SVGElement => {
  const el = document.createElementNS(SVG, name);
  for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, value);
  return el;
};

const BURST = Array.from({ length: 10 }, (_, i) => {
  const a = (i / 10) * 2 * Math.PI;
  const [from, to] = [16, i % 2 ? 24 : 31];
  return `M${(from * Math.cos(a)).toFixed(1)} ${(from * Math.sin(a)).toFixed(1)}L${(to * Math.cos(a)).toFixed(1)} ${(to * Math.sin(a)).toFixed(1)}`;
}).join("");

function drawPort(x: number, y: number, scale: number, last: boolean): SVGElement {
  // The cable reaches the last socket sideways, so that one is turned to face it.
  const turn = last ? " rotate(-90)" : "";
  const place = svgEl("g", { transform: `translate(${x} ${y}) scale(${scale})${turn}` });
  const port = svgEl("g", { class: "cable__port", "data-cable-port": "" });
  if (last) {
    // The plug goes into the last socket, which is drawn over it.
    port.append(svgEl("path", { class: "cable__plug", d: "M-3 -16H3V-10H5V3H-5V-10H-3Z" }));
  }
  port.append(
    svgEl("rect", { class: "cable__box", x: "-10", y: "-8", width: "20", height: "17", rx: "2" }),
    svgEl("path", { class: "cable__pins", d: "M-4.5 -4V1M-1.5 -4V1M1.5 -4V1M4.5 -4V1" }),
    svgEl("rect", { class: "cable__led", x: "-7", y: "4", width: "4", height: "2.5" }),
    svgEl("rect", { class: "cable__led", x: "3", y: "4", width: "4", height: "2.5" }),
    svgEl("path", { class: "cable__burst", d: BURST }),
  );
  place.append(port);
  return place;
}

export function initCable(): void {
  const svg = document.querySelector<SVGSVGElement>("[data-cable]");
  const main = svg?.parentElement;
  if (!svg || !main) return;
  const part = (name: string) => svg.querySelector<SVGElement>(`[data-cable-${name}]`)!;
  const [fill, jacket, core, pieceLayer, portLayer, head, tail] = [
    "fill",
    "jacket",
    "core",
    "pieces",
    "ports",
    "head",
    "tail",
  ].map(part) as [
    SVGElement,
    SVGElement,
    SVGElement,
    SVGElement,
    SVGElement,
    SVGElement,
    SVGElement,
  ];
  const dot = head.querySelector("circle")!;
  const links = Array.from({ length: TAIL_LINKS }, (_, i) =>
    svgEl("path", { d: "M0 0H1", opacity: String(1 - i / TAIL_LINKS) }),
  );
  tail.append(...links);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");

  let route: Route;
  let lit: { el: SVGElement; end: number }[] = [];
  let ports: Element[] = [];
  let total = 0;
  let at = 0;
  let frame = 0;
  let then = 0;

  const target = () => {
    if (reduced.matches) return total;
    const room = document.documentElement.scrollHeight - innerHeight;
    if (scrollY < 4) return 0;
    if (scrollY >= room - 4) return total;
    return lengthAtY(route, scrollY + innerHeight * 0.6 - main.offsetTop);
  };

  const paint = (speed: number) => {
    for (const piece of lit) piece.el.classList.toggle("is-lit", piece.end <= at + 1);
    ports.forEach((port, i) => port.classList.toggle("is-on", route.ports[i]! <= at + 1));
    const p = pointAt(route, at);
    dot.setAttribute("transform", `translate(${p.x} ${p.y})`);
    const reach = Math.sign(speed) * Math.min(TAIL_MAX, Math.abs(speed) * TAIL_PER_SPEED);
    tailAt(route, at, reach, TAIL_LINKS).forEach(({ x, y, angle, length }, i) => {
      links[i]!.setAttribute(
        "transform",
        `translate(${x} ${y}) rotate(${angle}) scale(${length} 1)`,
      );
    });
    head.classList.toggle("is-moving", Math.abs(speed) > 0.02);
  };

  const tick = (now: number) => {
    const dt = Math.min(50, Math.max(1, now - then));
    then = now;
    const gap = target() - at;
    if (reduced.matches || Math.abs(gap) < 0.5) {
      at += gap;
      frame = 0;
      paint(0);
      return;
    }
    // Easing alone would crawl the last few pixels: never slower than this, so the plug clicks home.
    const least = Math.min(Math.abs(gap), dt * SLOWEST);
    const move = Math.sign(gap) * Math.max(Math.abs(gap) * (1 - Math.exp(-dt / 140)), least);
    at += move;
    paint(move / dt);
    frame = requestAnimationFrame(tick);
  };
  const wake = () => {
    if (frame || !route) return;
    then = performance.now();
    frame = requestAnimationFrame(tick);
  };

  let size = "";
  const layOut = () => {
    const width = main.clientWidth;
    const next = `${width}x${main.offsetHeight}`;
    if (next === size) return;
    size = next;
    const bands = [...main.querySelectorAll<HTMLElement>(":scope > .band")];
    const origin = main.getBoundingClientRect().top;
    const wrap = bands[0]!.querySelector<HTMLElement>(".wrap")!;
    const edge = wrap.getBoundingClientRect().left + parseFloat(getComputedStyle(wrap).paddingLeft);
    const inset = Math.min(edge / 2, 72);
    const stops = bands.map((band) => {
      const top = band.getBoundingClientRect().top - origin;
      return { top, port: top + parseFloat(getComputedStyle(band).paddingTop) + 10 };
    });
    // Keep the light where it was, as a share of the cable, when the page changes size.
    const share = total ? at / total : 0;
    route = buildRoute(stops, {
      left: inset,
      right: width - inset,
      end: main.offsetHeight - END_GAP,
      corner: inset >= 40 ? 56 : 24,
      loop: inset >= 40 ? 18 : 0,
    });
    fill.setAttribute("d", leftOf(route, width, main.offsetHeight));
    total = route.lengths.at(-1)!;
    at = share * total;
    const d = toPath(route.points);
    jacket.setAttribute("d", d);
    core.setAttribute("d", d);
    lit = pieces(route, PIECE).map(({ d, end }) => ({
      el: svgEl("path", { class: "cable__piece", d }),
      end,
    }));
    pieceLayer.replaceChildren(...lit.map((piece) => piece.el));
    const scale = Math.min(1, (inset * 1.6) / 20);
    const drawn = route.ports.map((length, i) => {
      const p = pointAt(route, length);
      return drawPort(p.x, p.y, scale, i === route.ports.length - 1);
    });
    ports = drawn.map((port) => port.firstElementChild!);
    portLayer.replaceChildren(...drawn);
    svg.setAttribute("data-ready", "");
    paint(0);
    wake();
  };

  new ResizeObserver(layOut).observe(main);
  addEventListener("scroll", wake, { passive: true });
  reduced.addEventListener("change", wake);
}

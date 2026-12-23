// The hero's wall of websites (SiteLights.astro). At rest most windows idle and a few serve a
// request. A pointer passing over, or a tap, knocks windows out; each comes back by itself.
import { layoutSites, phaseAt, RECOVERY, type Box, type Site } from "../data/sites";

const TOUCH = 30;
const BLAST = 150;
/** Milliseconds for the blast to travel one pixel. */
const SPREAD = 1.6;
const REQUEST = 700;

export function initSiteLights(hero: HTMLElement): void {
  const canvas = hero.querySelector<HTMLCanvasElement>("[data-sites]");
  const copy = hero.querySelector<HTMLElement>(".hero__copy");
  const status = hero.querySelector<HTMLElement>("[data-sites-status]");
  const ctx = canvas?.getContext("2d");
  if (!canvas || !copy || !ctx) return;

  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const css = getComputedStyle(document.documentElement);
  const color = (name: string) => css.getPropertyValue(`--color-${name}`).trim();
  const [graphite, slate, steel, fog, ember] = ["graphite", "slate", "steel", "fog", "ember"].map(
    color,
  ) as [string, string, string, string, string];

  let sites: Site[] = [];
  const downAt = new Map<number, number>();
  const busyAt = new Map<number, number>();
  let frame = 0;
  let width = 0;
  let height = 0;

  const draw = (now: number) => {
    ctx.clearRect(0, 0, width, height);
    let down = 0;
    sites.forEach(({ x, y, w, h, look }, i) => {
      const hit = downAt.get(i);
      const phase = hit === undefined ? "up" : phaseAt(now - hit);
      if (hit !== undefined && now - hit >= RECOVERY) downAt.delete(i);
      if (phase === "down") down++;
      const asked = busyAt.get(i);
      const busy = asked === undefined ? 0 : Math.max(0, 1 - (now - asked) / REQUEST);
      if (asked !== undefined && busy === 0) busyAt.delete(i);

      ctx.globalAlpha = 1;
      ctx.strokeStyle = phase === "back" ? ember : phase === "down" ? graphite : slate;
      ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
      if (phase === "down") return;
      ctx.fillStyle = phase === "back" ? ember : steel;
      ctx.fillRect(x + 2, y + 2, 2, 1);
      // Four tiny layouts: a page of text, a banner, two columns, a sidebar.
      if (look === 0) {
        ctx.fillRect(x + 2, y + 5, 7, 1);
        ctx.fillRect(x + 2, y + 7, 4, 1);
      } else if (look === 1) {
        ctx.fillRect(x + 2, y + 5, w - 4, 3);
      } else if (look === 2) {
        ctx.fillRect(x + 2, y + 5, 4, 3);
        ctx.fillRect(x + 8, y + 5, 4, 3);
      } else {
        ctx.fillRect(x + 2, y + 5, 2, 3);
        ctx.fillRect(x + 6, y + 5, 6, 1);
      }
      if (busy > 0) {
        ctx.globalAlpha = busy;
        ctx.fillStyle = fog;
        ctx.fillRect(x + 2, y + 5, w - 4, h - 7);
      }
    });
    ctx.globalAlpha = 1;
    const text = down ? `${down} down, coming back` : "all online";
    if (status && status.textContent !== text) status.textContent = text;
  };

  const loop = (now: number) => {
    draw(now);
    frame = downAt.size || busyAt.size ? requestAnimationFrame(loop) : 0;
  };
  const wake = () => {
    if (!frame) frame = requestAnimationFrame(loop);
  };

  const layOut = () => {
    const box = canvas.getBoundingClientRect();
    if (!box.width) return;
    const ratio = Math.min(2, devicePixelRatio);
    width = box.width;
    height = box.height;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    const range = document.createRange();
    const keepOut: Box[] = [...copy.querySelectorAll<HTMLElement>("[data-clear]")].flatMap((el) => {
      range.selectNodeContents(el);
      return [...range.getClientRects()].map((r) => ({
        x: r.left - box.left,
        y: r.top - box.top,
        w: r.width,
        h: r.height,
      }));
    });
    sites = layoutSites(width, height, keepOut);
    downAt.clear();
    busyAt.clear();
    draw(performance.now());
  };

  const knock = (event: PointerEvent, radius: number, spread: number) => {
    if (reduced.matches) return;
    const box = canvas.getBoundingClientRect();
    const [px, py] = [event.clientX - box.left, event.clientY - box.top];
    const now = performance.now();
    sites.forEach((site, i) => {
      const distance = Math.hypot(site.x + site.w / 2 - px, site.y + site.h / 2 - py);
      if (distance < radius && !downAt.has(i)) downAt.set(i, now + distance * spread);
    });
    if (downAt.size) wake();
  };

  void document.fonts.ready.then(() => {
    new ResizeObserver(layOut).observe(canvas);
  });
  hero.addEventListener("pointermove", (event) => {
    if (event.pointerType === "mouse") knock(event, TOUCH, 0);
  });
  hero.addEventListener("pointerdown", (event) => {
    if (!(event.target as Element).closest("a, button")) knock(event, BLAST, SPREAD);
  });

  let visible = true;
  new IntersectionObserver(([entry]) => (visible = entry!.isIntersecting)).observe(canvas);
  setInterval(() => {
    if (!visible || document.hidden || reduced.matches || !sites.length) return;
    for (let i = 0; i < 4; i++) {
      busyAt.set(Math.floor(Math.random() * sites.length), performance.now());
    }
    wake();
  }, 450);
}

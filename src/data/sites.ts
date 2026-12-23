// The hero's wall of websites: where the windows go, and how one goes down and comes back.
export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}
export interface Site extends Box {
  /** Which of the little page layouts it shows. */
  look: number;
}

const PITCH = { x: 26, y: 22 };
const WINDOW = { w: 14, h: 10 };
/** Clear space kept around the copy: more above and below, so no row is squeezed between lines. */
export const CLEAR = { x: 18, y: 30 };
/** Fixed, so the wall is the same on every visit. */
const LOOKS = [0, 1, 0, 2, 3, 1, 0, 3, 2, 0, 1];

/** A grid of windows centred in the pane, leaving out any that would crowd the copy. */
export function layoutSites(width: number, height: number, keepOut: readonly Box[]): Site[] {
  const cols = Math.floor((width - 8) / PITCH.x);
  const rows = Math.floor((height - 8) / PITCH.y);
  const left = Math.round((width - cols * PITCH.x + PITCH.x - WINDOW.w) / 2);
  const top = Math.round((height - rows * PITCH.y + PITCH.y - WINDOW.h) / 2);
  const sites: Site[] = [];
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const site = {
        x: left + col * PITCH.x,
        y: top + row * PITCH.y,
        ...WINDOW,
        look: LOOKS[(row * 7 + col * 3 + ((row * col) % 5)) % LOOKS.length]!,
      };
      const crowded = keepOut.some(
        (box) =>
          site.x < box.x + box.w + CLEAR.x &&
          site.x + site.w > box.x - CLEAR.x &&
          site.y < box.y + box.h + CLEAR.y &&
          site.y + site.h > box.y - CLEAR.y,
      );
      if (!crowded) sites.push(site);
    }
  }
  return sites;
}

const DOWN = 800;
/** Milliseconds from being knocked out to being an ordinary window again. */
export const RECOVERY = 1300;

/** What a window shows `ms` after it was hit; a blast hits further windows a little later. */
export function phaseAt(ms: number): "up" | "down" | "back" {
  if (ms < 0 || ms >= RECOVERY) return "up";
  return ms < DOWN ? "down" : "back";
}

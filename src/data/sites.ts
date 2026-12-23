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
  /** 0–1: how strongly it shows. Windows fade out towards the copy. */
  strength: number;
}

const PITCH = { x: 26, y: 22 };
const WINDOW = { w: 14, h: 10 };
/** Clear space kept beside or below the copy. */
export const CLEAR = 16;
/** The left margin needs at least this much room; with less, the windows go under the copy. */
const SIDE_ROOM = 130;
/** Fixed, so the wall is the same on every visit. */
const LOOKS = [0, 1, 0, 2, 3, 1, 0, 3, 2, 0, 1];

/** A fixed, even-looking scatter between 0 and 1. */
const scatter = (col: number, row: number): number => {
  const n = Math.sin(col * 127.1 + row * 311.7) * 43758.5453;
  return n - Math.floor(n);
};

/**
 * A grid of windows that washes in from one edge of the pane, the left, or the bottom when the
 * margin is narrow, and dissolves before it reaches the copy: nearer to it the windows get both
 * fainter and fewer. One direction only, so the copy never sits in a cut-out.
 */
export function layoutSites(width: number, height: number, copy: Box): Site[] {
  const cols = Math.floor((width - 8) / PITCH.x);
  const rows = Math.floor((height - 8) / PITCH.y);
  const left = Math.round((width - cols * PITCH.x + PITCH.x - WINDOW.w) / 2);
  const top = Math.round((height - rows * PITCH.y + PITCH.y - WINDOW.h) / 2);
  const beside = copy.x >= SIDE_ROOM;
  const room = (beside ? copy.x : height - (copy.y + copy.h)) - CLEAR;
  const sites: Site[] = [];
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const box = { x: left + col * PITCH.x, y: top + row * PITCH.y, ...WINDOW };
      const away = beside ? copy.x - (box.x + box.w) : box.y - (copy.y + copy.h);
      const t = Math.min(1, Math.max(0, (away - CLEAR) / (room * 0.8)));
      const strength = t * t * (3 - 2 * t);
      if (strength < 0.04 || strength < scatter(col, row) * 0.6) continue;
      const look = LOOKS[(row * 7 + col * 3 + ((row * col) % 5)) % LOOKS.length]!;
      sites.push({ ...box, look, strength });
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

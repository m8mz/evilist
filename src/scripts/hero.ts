// Wires the hero's live parts. Each init checks reduced motion and pointer type itself.
import { initHtop } from "./htop";
import { initSiteLights } from "./site-lights";
import { initStackNetwork } from "./stack-network";
import { initTilt } from "./tilt";

export function initHero(): void {
  const hero = document.querySelector<HTMLElement>("[data-hero]");
  if (!hero) return;
  initHtop(hero);
  initSiteLights(hero);
  initTilt(hero);
  initStackNetwork(hero);
}

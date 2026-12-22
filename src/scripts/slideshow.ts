// The journey slideshow (docs/superpowers/specs/2026-12-22-journey-slideshow-design.md). The row is
// a native scroll-snap container, so swipes, trackpads and vertical page scrolling stay the
// browser's. This script picks the active card and drives the arrows, chips and arrow keys.

/** Keeps a target index on the deck, so a click past either end stays put. */
export const clampIndex = (i: number, count: number): number => Math.max(0, Math.min(count - 1, i));

/** The index whose resting scroll position is closest to `scrollLeft`. */
export function nearestIndex(rests: readonly number[], scrollLeft: number): number {
  let best = 0;
  rests.forEach((rest, i) => {
    if (Math.abs(rest - scrollLeft) < Math.abs(rests[best]! - scrollLeft)) best = i;
  });
  return best;
}

/** The tilt in degrees for a pointer at (fx, fy), both 0–1 across the card. */
export const tiltFor = (fx: number, fy: number): { rx: number; ry: number } => ({
  rx: (fy - 0.5) * -4,
  ry: (fx - 0.5) * 5,
});

export function initSlideshow(root: HTMLElement): void {
  const track = root.querySelector<HTMLElement>("[data-show-track]")!;
  const slides = [...root.querySelectorAll<HTMLElement>("[data-slide]")];
  const picks = [...root.querySelectorAll<HTMLButtonElement>("[data-show-pick]")];
  const prev = root.querySelector<HTMLButtonElement>("[data-show-prev]")!;
  const next = root.querySelector<HTMLButtonElement>("[data-show-next]")!;
  const live = root.querySelector<HTMLElement>("[data-show-live]")!;
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  let active = 0;
  // While a button's own scroll runs, the scroll position must not pick the card: otherwise a
  // second quick click would count from whichever card happens to be passing by.
  let steering: number | undefined;

  const rest = (i: number): number => {
    const slide = slides[i]!;
    return slide.offsetLeft - (track.clientWidth - slide.offsetWidth) / 2;
  };

  const show = (i: number): void => {
    active = i;
    root.dataset.active = String(i);
    slides.forEach((slide, n) => {
      slide.classList.toggle("is-active", n === i);
      slide.classList.toggle("is-before", n < i);
    });
    picks.forEach((pick, n) => {
      if (n === i) pick.setAttribute("aria-current", "true");
      else pick.removeAttribute("aria-current");
    });
    // aria-disabled, not disabled: a disabled button would drop keyboard focus at the ends.
    prev.setAttribute("aria-disabled", String(i === 0));
    next.setAttribute("aria-disabled", String(i === slides.length - 1));
  };

  const pick = (i: number): void => {
    if (i === active) return;
    show(i);
    live.textContent = picks[i]!.getAttribute("aria-label");
  };

  const release = (): void => {
    clearTimeout(steering);
    steering = undefined;
  };

  const go = (i: number): void => {
    const target = clampIndex(i, slides.length);
    pick(target);
    release();
    steering = window.setTimeout(release, 2000); // in case scrollend never comes
    track.scrollTo({ left: rest(target), behavior: calm.matches ? "instant" : "smooth" });
  };

  track.addEventListener(
    "scroll",
    () => {
      if (steering !== undefined) return;
      const rests = slides.map((_, i) => rest(i));
      pick(nearestIndex(rests, track.scrollLeft));
    },
    { passive: true },
  );
  // An interrupted scroll may end early: only the end at the target hands control back.
  track.addEventListener("scrollend", () => {
    if (Math.abs(track.scrollLeft - rest(active)) < 2) release();
  });
  // A swipe or a sideways trackpad scroll takes over from a button at once.
  track.addEventListener("pointerdown", release);
  track.addEventListener(
    "wheel",
    (e) => {
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) release();
    },
    { passive: true },
  );
  addEventListener("resize", () => track.scrollTo({ left: rest(active), behavior: "instant" }));

  // Safari doesn't focus a clicked button; focus it so the arrow keys work straight after.
  root.addEventListener("click", (e) =>
    (e.target as Element).closest("button")?.focus({ preventScroll: true }),
  );
  prev.addEventListener("click", () => go(active - 1));
  next.addEventListener("click", () => go(active + 1));
  picks.forEach((button, i) => button.addEventListener("click", () => go(i)));
  slides.forEach((slide, i) =>
    slide.addEventListener("click", () => {
      if (i !== active) go(i);
    }),
  );
  root.addEventListener("keydown", (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return; // leave browser shortcuts alone
    if (e.key === "ArrowLeft") go(active - 1);
    else if (e.key === "ArrowRight") go(active + 1);
    else return;
    e.preventDefault();
  });

  if (matchMedia("(hover: hover) and (pointer: fine)").matches && !calm.matches) {
    for (const slide of slides) {
      const card = slide.querySelector<HTMLElement>("[data-card]")!;
      const tilt = (fx: number, fy: number): void => {
        const { rx, ry } = tiltFor(fx, fy);
        card.style.setProperty("--rx", `${rx}deg`);
        card.style.setProperty("--ry", `${ry}deg`);
      };
      slide.addEventListener("pointermove", (e) => {
        const box = slide.getBoundingClientRect();
        tilt((e.clientX - box.left) / box.width, (e.clientY - box.top) / box.height);
      });
      slide.addEventListener("pointerleave", () => tilt(0.5, 0.5));
    }
  }

  show(0);
  root.dataset.ready = "";
  // The first card prints its lines when it is actually on screen.
  new IntersectionObserver(
    (entries, observer) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      root.dataset.live = "";
      observer.disconnect();
    },
    { threshold: 0.25 },
  ).observe(track);
}

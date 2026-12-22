# 0005 — The journey is an HTML slideshow; Three.js goes

- **Status:** Accepted
- **Date:** 2026-12-22
- **Decider:** Marcus Hancock-Gaillard
- **Replaces:** [0004](0004-three-js-in-the-journey.md)

## Context

The WebGL deck (ADR 0004) tied seven ranks to the page's scroll. It wasn't reliable to scroll
through, it made up about half of the home page's height, and it cost about 5,000 lines and 150 KB
of lazy JavaScript. The site's readers want something quick.

## Decisions

| Area     | Decision                                                                                                             |
| -------- | -------------------------------------------------------------------------------------------------------------------- |
| Journey  | A left-to-right slideshow in HTML, CSS scroll-snap and a small script. It never holds the page's vertical scroll.    |
| Three.js | Not allowed anywhere on the site. `pnpm size` fails if a Three.js or deck chunk ships.                               |
| Energy   | SVG flames and eye glow at S and S+ only, inside the portrait window. SVG gradients are allowed there, nowhere else. |
| Violet   | ADR 0003 stands: violet exists only inside the journey art.                                                          |
| Motion   | ADR 0002 applies again without an exception: animate `transform` and `opacity` only.                                 |
| Glow     | No CSS `box-shadow`, `filter` or `text-shadow`, as before.                                                           |

## Consequences

- One list of real HTML replaces the canvas and its hidden twin.
- The deck, its perf and tear tools, and `three` are removed once the slideshow is approved.

# Journey slideshow — design

- **Date:** 2026-12-22
- **Status:** Approved by Marcus from the working prototype (`prototype/journey-slideshow`, `d130ea5`)
- **Supersedes:** `2026-09-25-journey-card-deck-design.md`
- **Decision:** ADR 0005 (replaces 0004)

## Why

The WebGL deck pinned the page for seven screens. Scrolling through it was unreliable, and it was
hard to get to the end of the page. The readers are mostly tech people reviewing the site: they
want to skim. When an effect and ease of use conflict, ease of use wins.

## Goals

- One look tells you what it is; one click moves one rank. The page always scrolls normally past it.
- Keep the character's rise from E to S+ and the feel of a player card.
- Real HTML: one list for the eye, for screen readers and for search.

**Not goals:** autoplay, 3D rendering, smoke, fog, bloom, orientation tilt, deep links to a rank.
**It fails if** the page ever holds a vertical scroll, or a click lands on the wrong card.

## Approaches

1. **Portrait plus SVG energy (picked).** Rendered portraits as transparent WebP, with animated SVG
   flames and eye glow around them. Keeps the character's detail; small and dependable.
2. **Character redrawn as SVG.** Prototyped at S+. It lost his likeness, and seven would be needed.
3. **Auto-traced SVG.** Ruled out: the September scene was 796 KB (240 KB gzipped).

## Design

- **Movement:** a native horizontal scroll-snap row. Buttons call `scrollTo`; swipes and trackpads
  are the browser's own. The script only decides which card is active.
- **Controls:** previous and next on the card's edges, seven rank chips, and the arrow keys. Ends
  are `aria-disabled`, so focus is never dropped. Chips sit under the card on desktop and above it
  below 60rem, so tapping never hides the portrait.
- **Card:** portrait beside the stats at 60rem and up, stacked below. Rank, dates, title, org,
  summary, skills (eight, then +N), XP, tenure, and the log line on desktop. Desktop cards share one
  height; stacked cards take their own.
- **Motion:** the arriving card turns to face you, its lines print, the XP fills. A slight tilt under
  a mouse. Flames at S (low) and S+ (full), running only on the active card.
- **Reduced motion:** cards change instantly and nothing animates. **No JavaScript:** the row still
  scrolls, every line is visible and the controls are hidden.
- **Character:** original, with light-brown skin and loose dark curls. Renders and job IDs are in
  `docs/imagery.md`; sources live in `src/images/ranks/`.

## Budgets

Portraits: 800 px at most 120 KB, 400 px at most 40 KB. No Three.js or deck chunk in any page.

## Tests

Unit: the rank helpers, the art records and the rendered markup. E2E at desktop, phones and iPad:
one click per rank, fast clicks, chips, keys, swipe, both ends, vertical scroll passing through,
reduced motion and no JavaScript. Visual baselines at E, S and S+.

## Order

Build the slideshow on `feat/journey-slideshow` first. After Marcus's review, delete the deck, its
tools and tests, and Three.js.

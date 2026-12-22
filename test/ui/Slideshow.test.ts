import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import Slideshow from "../../src/components/journey/Slideshow.astro";
import { career } from "../../src/data/career";
import { rankArt } from "../../src/data/ranks";
import { render } from "../render";

const props = { now: new Date(2026, 8, 25) };
const html = await render(Slideshow, { props });
const slides = html.match(/<li class="slide[\s\S]*?<\/article>/g) ?? [];
const escape = (s: string) => s.replace(/&/g, "&amp;").replace(/'/g, "&#39;");

describe("Slideshow", () => {
  it("is one list of seven rank cards in career order, the first active", () => {
    expect(html).toMatch(/<ol class="show__track"[^>]*role="list"/);
    expect(slides).toHaveLength(career.length);
    slides.forEach((slide, i) => {
      expect(slide).toContain(`data-slide="${career[i]!.id}"`);
      expect(slide.includes("is-active")).toBe(i === 0);
    });
  });

  it("prints each stage's title, org, summary and log as real text", () => {
    slides.forEach((slide, i) => {
      const stage = career[i]!;
      for (const text of [stage.shortTitle ?? stage.title, stage.org, stage.summary, stage.log]) {
        expect(slide).toContain(escape(text));
      }
    });
  });

  it("computes tenure and XP against the given date", () => {
    expect(slides[5]).toMatch(/<dd[^>]*>19 months<\/dd>/);
    expect(slides[6]).toMatch(/<dd[^>]*>4 years, 10 months<\/dd>/);
    expect(slides[6]).toContain("100%");
    expect(slides[5]!.match(/xp__block is-lit/g)).toHaveLength(5);
  });

  it("caps skills at eight plus the rest", () => {
    const list = slides[5]!.match(/<ul class="line card__skills"[\s\S]*?<\/ul>/)![0];
    expect(list.match(/<li/g)).toHaveLength(9);
    expect(list).toContain(">+6<");
  });

  it("labels every portrait as an illustration and loads it lazily", () => {
    slides.forEach((slide, i) => {
      const img = slide.match(/<img[^>]*>/)![0];
      expect(img).toContain(`alt="Illustration: ${rankArt[i]!.subject}"`);
      expect(img).toContain('loading="lazy"');
    });
  });

  it("puts energy on S and S+ only, with gradient ids that do not collide", () => {
    expect(slides.map((s) => (s.match(/data-energy=/g) ?? []).length)).toEqual([
      0, 0, 0, 0, 0, 2, 2,
    ]);
    const ids = [...html.matchAll(/Gradient id="([^"]+)"/g)].map((m) => m[1]);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("has labelled arrows and one chip per rank", () => {
    expect(html).toMatch(/data-show-prev[^>]*aria-label="Previous rank"[^>]*aria-disabled="true"/);
    expect(html).toMatch(/data-show-next[^>]*aria-label="Next rank"/);
    const picks = html.match(/<button[^>]*data-show-pick[^>]*>/g) ?? [];
    expect(picks).toHaveLength(career.length);
    picks.forEach((pick, i) => {
      const stage = career[i]!;
      expect(pick).toContain(
        `aria-label="Rank ${stage.rankLabel}, ${stage.shortTitle ?? stage.title}"`,
      );
      expect(pick.includes('aria-current="true"')).toBe(i === 0);
    });
  });

  it("ships no inline styles, canvas or video, and never touches vertical scrolling", () => {
    expect(html).not.toMatch(/ style=|<canvas|<video/);
    const script = readFileSync("src/scripts/slideshow.ts", "utf8");
    expect(script).not.toMatch(
      /window\.scrollTo|scrollIntoView|deltaY\)?;?\s*\n?\s*e\.preventDefault/,
    );
  });

  it("has a real italic to set the quote in", () => {
    const config = readFileSync("astro.config.ts", "utf8");
    expect(config).toMatch(/styles:\s*\["normal",\s*"italic"\]/);
  });
});

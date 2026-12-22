import { describe, expect, it } from "vitest";
import Hero from "../../src/components/home/Hero.astro";
import { headline, site } from "../../src/data/site";
import { render } from "../render";

describe("Hero", () => {
  it("names Marcus in the h1, with the role and place, before the story", async () => {
    const html = await render(Hero);
    expect(html).toMatch(new RegExp(`<h1[^>]*>${site.name}</h1>`));
    expect(html).toMatch(/class="hero__role"[^>]*>Sr\. Systems Architect, Mesa, Arizona</);
    expect(html.indexOf("hero__role")).toBeLessThan(html.indexOf("hero__headline"));
    expect(html).toContain(headline.before);
    expect(html).toContain(headline.now);
  });

  it("keeps the copy column clear: no terminal text behind it", async () => {
    const html = await render(Hero);
    expect(html).not.toContain("hero__pane--term");
    const copy = html.slice(html.indexOf("hero__copy"), html.indexOf("hero__visual"));
    expect(copy).not.toContain("htop");
  });

  it("draws the network behind the portrait and the meters under it, both inert", async () => {
    const html = await render(Hero);
    expect(html).toMatch(/class="hero__pane hero__pane--net"[^>]*aria-hidden="true"/);
    expect(html).toMatch(/class="hero__pane hero__pane--net"[^>]*\sinert(?:=""|[\s>])/);
    expect(html).toContain('<svg class="net"');
    expect(html).toContain("htop__screen hero__htop");
  });

  it("keeps the framed portrait with the S+ chip, ready to tilt", async () => {
    const html = await render(Hero);
    expect(html).toContain("marcus@evilist:~");
    expect(html).toContain("S+ rank: Sr. Systems Architect");
    expect(html).toMatch(/<figure class="hero__portrait"[^>]*data-tilt/);
    expect(html).not.toContain("style=");
  });
});

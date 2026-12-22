import { describe, expect, it } from "vitest";
import OffTheClock from "../../src/components/home/OffTheClock.astro";
import { now } from "../../src/data/now";
import { render } from "../render";

const html = await render(OffTheClock);

describe("OffTheClock", () => {
  it("leads with the games, the anime and the lifting", () => {
    const heads = [...html.matchAll(/<h3 class="otc__head"[^>]*>([^<]+)</g)].map((m) => m[1]);
    expect(heads).toEqual(["Playing", "Watching", "Lifting"]);
    for (const item of [...now.playing, ...now.watching]) expect(html).toContain(`>${item}<`);
    expect(html.match(/class="otc__list" role="list"/g)).toHaveLength(2);
  });

  it("gives the rig one line and leaves its full specs to /now", () => {
    expect(html).toContain(now.rigLine);
    expect(html).toContain('href="/now"');
    for (const key of ["board", "case"]) {
      expect(html).not.toContain(now.rig.find((row) => row.key === key)!.value);
    }
  });

  it("draws the training texture, labelled as illustrative, with no numbers", () => {
    expect(html).toContain('aria-label="Illustrative training rhythm"');
    expect(html.match(/class="log-bars__bar"/g)).toHaveLength(12);
  });
});

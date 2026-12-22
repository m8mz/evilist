import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import About from "../../src/components/home/About.astro";
import { render } from "../render";

describe("About", () => {
  it("states the three rules as headings, each with what it means in practice", async () => {
    const html = await render(About);
    const rules = [...html.matchAll(/<h3 class="rules__rule"[^>]*>([^<]+)</g)].map((m) => m[1]);
    expect(rules).toEqual([
      "Design for failure first.",
      "Automate it before doing it twice.",
      "Write it down.",
    ]);
    expect(html.match(/class="rules__practice"/g)).toHaveLength(3);
  });

  it("links to the career note, which exists", async () => {
    expect(await render(About)).toContain('href="/notes/ten-years-t1-to-architect"');
    expect(existsSync("src/content/notes/ten-years-t1-to-architect.mdx")).toBe(true);
  });
});

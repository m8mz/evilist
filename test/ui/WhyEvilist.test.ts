import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import WhyEvilist from "../../src/components/home/WhyEvilist.astro";
import { render } from "../render";

describe("WhyEvilist", () => {
  it("leads with the choice, says what the name doesn't mean, and links to the note", async () => {
    const html = await render(WhyEvilist);
    expect(html).toContain("I always understood the villain.");
    expect(html).toContain("Not the cruelty.");
    expect(html).toContain('href="/notes/why-evilist"');
    expect(existsSync("src/content/notes/why-evilist.mdx")).toBe(true);
  });

  it("says the note's fable is made up", () => {
    const note = readFileSync("src/content/notes/why-evilist.mdx", "utf8");
    expect(note).toMatch(/## A fable[^#]*It's made up\./);
  });
});

import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import WhyEvilist from "../../src/components/home/WhyEvilist.astro";
import { render } from "../render";

describe("WhyEvilist", () => {
  it("tells the fable in three lines and links to the full story, which exists", async () => {
    const html = await render(WhyEvilist);
    expect(html.match(/class="fable"[^>]*>([\s\S]*?)<\/div>/)![1]!.match(/<p/g)).toHaveLength(3);
    expect(html).toContain('href="/notes/why-evilist"');
    expect(existsSync("src/content/notes/why-evilist.mdx")).toBe(true);
  });

  it("says the full story is a fable", () => {
    expect(readFileSync("src/content/notes/why-evilist.mdx", "utf8")).toContain("here's the fable");
  });
});

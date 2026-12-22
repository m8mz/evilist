import { describe, expect, it } from "vitest";
import Services from "../../src/components/home/Services.astro";
import { services } from "../../src/data/services";
import { render } from "../render";

describe("Services", () => {
  it("lists every service with what it covers, and a way to ask", async () => {
    const html = await render(Services);
    const names = [...html.matchAll(/<dt[^>]*>([^<]+)</g)].map((m) => m[1]);
    expect(names).toEqual(services.map((s) => s.name));
    expect(html.match(/<dd/g)).toHaveLength(services.length);
    expect(html).toContain('href="/contact"');
  });
});

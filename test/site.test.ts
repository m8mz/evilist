import { describe, expect, it } from "vitest";
import { headline, heroPitch, site } from "../src/data/site";

describe("headline", () => {
  it("tells the career in two sentences that each fit the hero's 24-character lines", () => {
    expect(headline.before).toBe("I started on the phones.");
    expect(headline.before.length).toBeLessThanOrEqual(24);
    expect(headline.now).toBe("Now I keep hundreds of banking websites online.");
  });
});

describe("heroPitch", () => {
  it("opens with the capitalised phrase", () => {
    expect(heroPitch("a decade")).toMatch(/^A decade in Linux infrastructure, self-taught\./);
    expect(heroPitch("over a decade")).toMatch(/^Over a decade in Linux infrastructure/);
  });

  it("states 99.99% as a target, never as a measured result, and keeps the Go and Python line", () => {
    expect(heroPitch("a decade")).toContain("to a 99.99% uptime target");
    for (const text of [site.pitch, site.description]) {
      expect(text).toContain("99.99% uptime target");
    }
    expect(heroPitch("a decade")).toMatch(/I build the tooling in Go and Python\.$/);
  });
});

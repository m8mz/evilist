import { describe, expect, it } from "vitest";
import { headline, heroPitch } from "../src/data/site";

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

  it("keeps the uptime claim and the Go and Python line", () => {
    expect(heroPitch("a decade")).toContain("at 99.99%");
    expect(heroPitch("a decade")).toMatch(/I build the tooling in Go and Python\.$/);
  });
});

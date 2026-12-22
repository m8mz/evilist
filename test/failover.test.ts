import { describe, expect, it } from "vitest";
import Failover from "../src/components/home/Failover.astro";
import { atRest, bringBack, statusText, takeDown } from "../src/data/failover";
import { render } from "./render";

describe("the failover drill's steps", () => {
  it.each([
    ["takeDown", takeDown, "standby"],
    ["bringBack", bringBack, "primary"],
  ] as const)(
    "%s starts at once, runs in order, ends online and is over in 4 s",
    (_, steps, end) => {
      expect(steps[0]!.at).toBe(0);
      const times = steps.map((s) => s.at);
      expect(times).toEqual([...times].sort((a, b) => a - b));
      expect(times.at(-1)).toBeLessThanOrEqual(4000);
      expect(steps.at(-1)!.state).toBe(end);
      expect(steps.at(-1)!.line).toMatch(/^site: online/);
    },
  );

  it("always has one datacenter serving, except while it reroutes", () => {
    for (const [state, text] of Object.entries(statusText)) {
      const serving = [text.dc1, text.dc2].filter((t) => t === "serving").length;
      expect(serving, state).toBe(state === "failing" ? 0 : 1);
      expect(text.site, state).toBe(state === "failing" ? "rerouting" : "online");
    }
  });
});

describe("Failover", () => {
  it("shows normal service without the script, and says it is a simulation", async () => {
    const html = await render(Failover);
    expect(html).toContain('data-state="primary"');
    expect(html).toContain(atRest);
    expect(html).toContain("A simplified simulation");
    expect(html).toMatch(/<button type="button"/);
    expect(html).toMatch(/role="log"/);
    expect(html).not.toContain(" style=");
  });
});

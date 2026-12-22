import { describe, expect, it } from "vitest";
import Failover from "../src/components/home/Failover.astro";
import {
  atRest,
  attack,
  attackOver,
  bringBack,
  filters,
  MAX_LINE,
  statusText,
  takeDown,
} from "../src/data/failover";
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
      expect(steps.at(-1)!.line).toMatch(/^sites: online/);
    },
  );

  it("brings every filter into play during an attack, in 4 s", () => {
    expect(attack.flatMap((s) => s.filter ?? [])).toEqual(filters.map((f) => f.id));
    expect(attack[0]!.at).toBe(0);
    expect(attack.at(-1)!.at).toBeLessThanOrEqual(4000);
  });

  it("keeps each log line to one row on a phone", () => {
    for (const line of [...takeDown, ...bringBack, ...attack].map((s) => s.line).concat(attackOver))
      expect(line.length, line).toBeLessThanOrEqual(MAX_LINE);
  });

  it("always has one datacenter serving, except while it reroutes", () => {
    for (const [state, text] of Object.entries(statusText)) {
      const serving = [text.dc1, text.dc2].filter((t) => t === "serving").length;
      expect(serving, state).toBe(state === "failing" ? 0 : 1);
      expect(text.sites, state).toBe(state === "failing" ? "rerouting" : "online");
    }
  });
});

describe("Failover", () => {
  it("shows normal service without the script, and says it is a simulation", async () => {
    const html = await render(Failover);
    expect(html).toContain('data-state="primary"');
    expect(html).toContain(atRest);
    expect(html).toContain("A simplified simulation");
    expect(html.match(/<button type="button"/g)).toHaveLength(2);
    expect(html).toContain("made-up numbers");
    for (const f of filters) expect(html).toContain(`data-filter="${f.id}"`);
    expect(html).toMatch(/role="log"/);
    expect(html).not.toContain(" style=");
  });
});

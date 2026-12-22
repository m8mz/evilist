import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { career } from "../src/data/career";
import { rankArt, rankPortrait } from "../src/data/ranks";

describe("rank art", () => {
  it("has one record per career stage, in rank order", () => {
    expect(rankArt.map((a) => a.id)).toEqual(career.map((s) => s.id));
  });

  it("names the rank in every alt subject, without the 'Illustration:' prefix", () => {
    rankArt.forEach((a, i) => {
      expect(a.subject).toContain(`the journey character at rank ${career[i]!.rankLabel},`);
      expect(a.subject).not.toMatch(/^illustration/i);
    });
  });

  it("gives energy to S and S+ only, low then full (ADR 0005)", () => {
    const levels = rankArt.filter((a) => a.energy).map((a) => [a.id, a.energy!.level]);
    expect(levels).toEqual([
      ["linux-engineer", "low"],
      ["systems-architect", "full"],
    ]);
  });

  it("has a transparent 4:5 cut-out for every rank", async () => {
    for (const a of rankArt) {
      expect(rankPortrait(a.id), a.id).toBeDefined();
      const image = sharp(`src/images/ranks/${a.id}.webp`);
      const { width, height } = await image.metadata();
      expect(width! / height!, a.id).toBeCloseTo(0.8, 1);
      expect((await image.stats()).isOpaque, a.id).toBe(false);
    }
  });
});

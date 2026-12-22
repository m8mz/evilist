// The journey slideshow's art per career stage: what each portrait shows (its alt text) and the
// energy around it. Keyed by CareerStage.id, in rank order. Sources: src/images/ranks/<id>.webp,
// transparent cut-outs imported by scripts/import-rank.mjs (prompts and job ids: docs/imagery.md).
import type { ImageMetadata } from "astro";

export type EnergyLevel = "low" | "full";

export interface RankArt {
  id: string;
  /** What the portrait shows; the alt text becomes "Illustration: <subject>". */
  subject: string;
  /** Violet flames and eye glow, only at S and S+. `eyes` are in the 805 × 1000 portrait space. */
  energy?: { level: EnergyLevel; eyes: readonly [x: number, y: number][] };
}

export const rankArt: readonly RankArt[] = [
  {
    id: "t1-support",
    subject:
      "the journey character at rank E, a broad-shouldered young man with brown skin, loose dark curls, a scar and two silver spikes at one eyebrow, a nose stud and black ear plugs, wide-eyed and anxious in a grey hoodie with a headset around his neck",
  },
  {
    id: "web-concierge",
    subject:
      "the journey character at rank D, standing straighter in a fitted black polo, with the start of a smile",
  },
  {
    id: "professional-services",
    subject:
      "the journey character at rank C, calm and determined in a black henley with a laptop-bag strap across his chest",
  },
  {
    id: "t3-support",
    subject:
      "the journey character at rank B, muscular in a black T-shirt, a coiled ethernet cable over one shoulder",
  },
  {
    id: "sysadmin",
    subject:
      "the journey character at rank A, holding a laptop, his eyes turned violet, with a knowing half-smile",
  },
  {
    id: "linux-engineer",
    subject:
      "the journey character at rank S, in a black suit and white shirt, his violet eyes glowing and low violet flames at his shoulders",
    energy: {
      level: "low",
      eyes: [
        [347, 292],
        [455, 292],
      ],
    },
  },
  {
    id: "systems-architect",
    subject:
      "the journey character at rank S+, in a long black coat edged with violet light, eyes blazing and tall violet flames rising behind him",
    energy: {
      level: "full",
      eyes: [
        [347, 290],
        [455, 290],
      ],
    },
  },
];

const files = import.meta.glob<ImageMetadata>("../images/ranks/*.webp", {
  eager: true,
  import: "default",
});

export function rankPortrait(id: string): ImageMetadata {
  const file = files[`../images/ranks/${id}.webp`];
  if (!file) throw new Error(`No rank portrait for ${id}`);
  return file;
}

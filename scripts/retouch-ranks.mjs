// Makes the seven rank cut-outs agree on the character's fixed details, which the image model draws
// a little differently each time: one skin tone, the slit through his left eyebrow, the nose stud.
// Also crops to the 805:1000 card frame, close enough that those details read at card size.
// Usage: node scripts/retouch-ranks.mjs <dir with <id>.png cut-outs, 1856 × 2304> <out dir>
// Coordinates are in those renders' pixels (job ids: docs/imagery.md), so new renders need new ones.
import { mkdirSync } from "node:fs";
import sharp from "sharp";

const SKIN = [186, 122, 90];
const skin = `rgb(${SKIN})`;
const highlight = "rgb(214,160,130)";

/** `cheek` is a flat patch of base skin; `stud` its nostril; `paint` is SVG drawn over the skin. */
const RANKS = {
  "t1-support": { cheek: [1040, 720], stud: [978, 747], left: 115 },
  "web-concierge": {
    cheek: [1040, 720],
    stud: [959, 757],
    paint: `<path d="M1041 559L1056 558L1072 600L1057 603Z" fill="${skin}"/>`,
  },
  "professional-services": { cheek: [1040, 720], stud: [959, 757] },
  "t3-support": { cheek: [1040, 720], stud: [959, 757] },
  sysadmin: {
    cheek: [1040, 720],
    stud: [959, 757],
    paint: `<path d="M1040 562L1053 560L1071 596L1058 601Z" fill="${skin}"/><circle cx="1025" cy="841" r="10" fill="${skin}"/><path d="M1008 850Q1017 848 1023 842" fill="none" stroke="#1d1216" stroke-width="4" stroke-linecap="round"/>`,
  },
  "linux-engineer": {
    cheek: [1040, 720],
    stud: [959, 758],
    paint: `<ellipse cx="923" cy="761" rx="13" ry="11" fill="${skin}"/><path d="M910 768Q928 764 934 752Q939 768 928 770Z" fill="${highlight}"/>`,
  },
  // The model scribbled above this brow; the same patch of S is clean and lines up.
  "systems-architect": {
    cheek: [1040, 740],
    stud: [960, 757],
    patch: { from: "linux-engineer", left: 1062, top: 528, width: 32, height: 30 },
  },
};

const ramp = (v, from, to) => Math.min(1, Math.max(0, (v - from) / (to - from)));

/** Shifts every skin pixel by the ratio that takes this render's cheek to SKIN. */
async function graded(file, [cx, cy]) {
  const { data, info } = await sharp(file)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const at = (x, y) => (y * info.width + x) * 4;
  const base = [0, 0, 0];
  for (let y = cy - 10; y < cy + 10; y++)
    for (let x = cx - 10; x < cx + 10; x++)
      for (let c = 0; c < 3; c++) base[c] += data[at(x, y) + c] / 400;
  const ratio = SKIN.map((v, c) => v / base[c]);
  for (let i = 0; i < data.length; i += 4) {
    const [r, g, b] = [data[i], data[i + 1], data[i + 2]];
    // Skin is warm and saturated; the hoodie, hair, line art and violet light are not.
    const amount = ramp((r - b) / (r || 1), 0.2, 0.32) * ramp(r, 60, 105) * ramp(g - b, -14, 0);
    if (amount) {
      for (let c = 0; c < 3; c++) {
        data[i + c] = Math.min(255, data[i + c] * (1 + (ratio[c] - 1) * amount));
      }
    }
  }
  return { base, image: sharp(data, { raw: info }).png() };
}

const [from, to] = process.argv.slice(2);
if (!from || !to) {
  console.error("Usage: node scripts/retouch-ranks.mjs <cut-outs dir> <out dir>");
  process.exit(1);
}
mkdirSync(to, { recursive: true });
for (const [id, { cheek, stud, paint = "", patch, left = 95 }] of Object.entries(RANKS)) {
  const file = `${from}/${id}.png`;
  const { width, height } = await sharp(file).metadata();
  if (width !== 1856 || height !== 2304) throw new Error(`${file} is ${width} × ${height}`);
  const { base, image } = await graded(file, cheek);
  const [x, y] = stud;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">${paint}
    <circle cx="${x}" cy="${y}" r="9" fill="${skin}"/>
    <circle cx="${x}" cy="${y}" r="6" fill="#d9d5dc" stroke="#17101a" stroke-width="2.6"/>
    <circle cx="${x - 1.6}" cy="${y - 1.8}" r="1.9" fill="#fff"/></svg>`;
  const layers = [{ input: Buffer.from(svg) }];
  if (patch) {
    const source = await graded(`${from}/${patch.from}.png`, RANKS[patch.from].cheek);
    const input = await sharp(await source.image.toBuffer())
      .extract(patch)
      .toBuffer();
    layers.unshift({ input, left: patch.left, top: patch.top });
  }
  const painted = await sharp(await image.toBuffer())
    .composite(layers)
    .png()
    .toBuffer();
  await sharp(painted)
    .extract({ left, top: 40, width: 1660, height: 2060 })
    .toFile(`${to}/${id}.png`);
  console.log(`${id}: skin rgb(${base.map(Math.round)}) → rgb(${SKIN})`);
}

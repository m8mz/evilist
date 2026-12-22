// Imports a rank portrait for the journey slideshow: a transparent cut-out (Higgsfield's background
// remover) becomes src/images/ranks/<stage-id>.webp at 1000 px.
//   node scripts/import-rank.mjs <cutout.png> <stage-id>
import sharp from "sharp";

const [input, id] = process.argv.slice(2);
if (!input || !/^[a-z0-9-]+$/.test(id ?? "")) {
  console.error("Usage: node scripts/import-rank.mjs <cutout.png> <stage-id>");
  process.exit(1);
}
if ((await sharp(input).stats()).isOpaque) {
  console.error(`${input} has no transparency: remove its background first.`);
  process.exit(1);
}
const out = `src/images/ranks/${id}.webp`;
const { width, height, size } = await sharp(input).resize(1000).webp({ quality: 82 }).toFile(out);
console.log(`${out}: ${width} × ${height}, ${(size / 1024).toFixed(0)} KB`);

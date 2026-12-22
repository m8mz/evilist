// Fails the build if asset budgets are exceeded (see CLAUDE.md "Budgets").
// - Initial JS on the home page: every module script and modulepreload referenced by index.html.
// - Self-hosted fonts: every woff2 Astro emitted. woff2 is already compressed, so raw bytes count.
//   There is a floor too: no fonts at all means the Fonts API entry broke and the site would ship
//   in the fallback face with every other gate green.
// - The journey slideshow: no Three.js or deck chunk may ship at all (ADR 0005), and the portraits
//   the home page's cards serve have a ceiling per width. A home page that names none fails.
// - dist/client/journey must not exist at all: the retired vector pipeline used to write there.
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { gzipSync } from "node:zlib";

const KB = 1024;
const BUDGETS = {
  initialHome: 100 * KB,
  fonts: 120 * KB,
  portrait400: 40 * KB,
  portrait800: 120 * KB,
};
const FONT_FLOOR = 20 * KB; // JetBrains Mono 400 + 700 + italic 400, latin: ~65 KB
const gz = (path) => gzipSync(readFileSync(path)).length;

/** Every module script and modulepreload a page's HTML references. */
const scriptsIn = (html) => [
  ...new Set(
    [
      ...html.matchAll(/<script[^>]+src="(\/_astro\/[^"]+\.js)"/g),
      ...html.matchAll(/<link[^>]+rel="modulepreload"[^>]+href="(\/_astro\/[^"]+\.js)"/g),
    ].map((m) => m[1]),
  ),
];

// A chunk's static imports (`from"./x.js"`, `import"./x.js"`, `export*from"./x.js"`), never a
// dynamic `import("./x.js")`: the quote sits right after "from"/"import" only in the static form.
const STATIC_IMPORT = /\b(?:from|import)["']([^"']+\.js)["']/g;

/** The set of scripts reachable from `entrySrcs` by following every static import, transitively. */
function staticClosure(entrySrcs) {
  const closure = new Set();
  const queue = [...entrySrcs];
  while (queue.length) {
    const src = queue.shift();
    if (closure.has(src)) continue;
    closure.add(src);
    const filePath = `dist/client${src}`;
    if (!existsSync(filePath)) continue;
    const code = readFileSync(filePath, "utf8");
    const dir = dirname(src);
    for (const m of code.matchAll(STATIC_IMPORT)) {
      const spec = m[1];
      queue.push(spec.startsWith(".") ? join(dir, spec) : spec);
    }
  }
  return closure;
}

const home = readFileSync("dist/client/index.html", "utf8");
const initial = [...staticClosure(scriptsIn(home))];
const initialBytes = initial.reduce(
  (sum, src) => sum + (existsSync(`dist/client${src}`) ? gz(`dist/client${src}`) : 0),
  0,
);

const fontDir = "dist/client/_astro/fonts";
const fontBytes = existsSync(fontDir)
  ? readdirSync(fontDir)
      .filter((f) => f.endsWith(".woff2"))
      .reduce((sum, f) => sum + statSync(`${fontDir}/${f}`).size, 0)
  : 0;

const rows = [
  ["Initial JS on / (gz)", initialBytes, BUDGETS.initialHome, 0],
  ["Fonts (woff2)", fontBytes, BUDGETS.fonts, FONT_FLOOR],
];

let failed = false;

const portraits = [...home.matchAll(/<img[^>]*class="card__portrait"[^>]*>/g)]
  .flatMap((img) => [...img[0].matchAll(/(\/_astro\/[^\s",]+) (\d+)w/g)])
  .map(([, path, width]) => ({ path, width: Number(width) }));
for (const [width, budget] of [
  [400, BUDGETS.portrait400],
  [800, BUDGETS.portrait800],
]) {
  const files = portraits.filter((p) => p.width === width).map((p) => `dist/client${p.path}`);
  if (!files.length) {
    console.log(`FAIL Portraits ${width}w: none referenced`);
    failed = true;
    continue;
  }
  for (const file of files.filter((f) => !existsSync(f))) {
    console.log(`FAIL portrait file missing: ${file}`);
    failed = true;
  }
  const largest = Math.max(0, ...files.filter((f) => existsSync(f)).map((f) => statSync(f).size));
  rows.push([`Portraits ${width}w (largest)`, largest, budget, 0]);
}

for (const [name, bytes, budget, floor] of rows) {
  const ok = bytes <= budget && bytes >= floor;
  failed ||= !ok;
  const range = floor ? `${floor / KB}–${budget / KB} KB` : `budget ${budget / KB} KB`;
  console.log(`${ok ? "ok  " : "FAIL"} ${name}: ${(bytes / KB).toFixed(1)} KB (${range})`);
}

const threeD = readdirSync("dist/client/_astro").filter((f) => /^(deck-|three).*\.js$/.test(f));
if (threeD.length) {
  console.log(`FAIL a Three.js or deck chunk ships: ${threeD.join(", ")}`);
  failed = true;
}

const journeyDir = "dist/client/journey";
if (existsSync(journeyDir)) {
  console.log("FAIL journey directory should not exist: dist/client/journey");
  failed = true;
}
process.exit(failed ? 1 : 0);

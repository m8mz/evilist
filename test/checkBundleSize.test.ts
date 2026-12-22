import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { gzipSync } from "node:zlib";
import { afterEach, describe, expect, it } from "vitest";

const SCRIPT = resolve("scripts/check-bundle-size.mjs");
let root: string | undefined;

const PORTRAIT =
  '<img src="/_astro/e.800.webp" srcset="/_astro/e.400.webp 400w, /_astro/e.800.webp 800w" class="card__portrait">';

interface Fake {
  /** Bytes per file under dist/client/_astro, over a passing set of fonts and portraits. */
  files?: Record<string, number>;
  body?: string;
}

/** A minimal fake build that passes every gate unless told otherwise. */
function fakeDist({ files = {}, body = PORTRAIT }: Fake = {}): string {
  root = mkdtempSync(join(tmpdir(), "size-"));
  mkdirSync(join(root, "dist/client/_astro/fonts"), { recursive: true });
  writeFileSync(join(root, "dist/client/index.html"), `<!doctype html><body>${body}</body>`);
  const all = { "fonts/a.woff2": 42_000, "e.400.webp": 5_000, "e.800.webp": 15_000, ...files };
  for (const [path, bytes] of Object.entries(all)) {
    if (bytes > 0) writeFileSync(join(root, "dist/client/_astro", path), Buffer.alloc(bytes, 1));
  }
  return root;
}

const run = (cwd: string) => spawnSync("node", [SCRIPT], { cwd, encoding: "utf8" });

afterEach(() => {
  if (root) rmSync(root, { recursive: true, force: true });
  root = undefined;
});

describe("check-bundle-size", () => {
  it("passes a build inside every budget", () => {
    const res = run(fakeDist());
    expect(res.stdout).toContain("ok   Fonts (woff2)");
    expect(res.stdout).toMatch(/ok {3}Portraits 400w \(largest\): 4\.9 KB \(budget 40 KB\)/);
    expect(res.stdout).toMatch(/ok {3}Portraits 800w \(largest\): 14\.6 KB \(budget 120 KB\)/);
    expect(res.status).toBe(0);
  });

  it("fails when no fonts were emitted, instead of shipping the fallback face", () => {
    const res = run(fakeDist({ files: { "fonts/a.woff2": 0 } }));
    expect(res.stdout).toMatch(/FAIL Fonts \(woff2\)/);
    expect(res.status).toBe(1);
  });

  it.each(["three.module.abc.js", "deck-stage.abc.js", "deck-bloom.abc.js"])(
    "fails if %s ships, even lazily (ADR 0005)",
    (name) => {
      const res = run(fakeDist({ files: { [name]: 10 } }));
      expect(res.stdout).toContain(`FAIL a Three.js or deck chunk ships: ${name}`);
      expect(res.status).toBe(1);
    },
  );

  it("counts chunks the entry imports toward the initial total, and fails over 100 KB", () => {
    const script = '<script type="module" src="/_astro/entry.js"></script>';
    const dist = fakeDist({ body: script + PORTRAIT });
    const entry = join(dist, "dist/client/_astro/entry.js");
    const helper = join(dist, "dist/client/_astro/helper.js");
    writeFileSync(entry, 'import"./helper.js";console.log(1);');
    writeFileSync(helper, randomBytes(50 * 1024));
    const kb =
      (gzipSync(readFileSync(entry)).length + gzipSync(readFileSync(helper)).length) / 1024;
    let res = run(dist);
    expect(res.stdout).toContain(`ok   Initial JS on / (gz): ${kb.toFixed(1)} KB`);
    expect(res.status).toBe(0);
    writeFileSync(helper, randomBytes(110 * 1024));
    res = run(dist);
    expect(res.stdout).toContain("FAIL Initial JS on /");
    expect(res.status).toBe(1);
  });

  it("fails portraits that are too heavy, missing or not named at all", () => {
    let res = run(fakeDist({ files: { "e.800.webp": 130_000 } }));
    expect(res.stdout).toMatch(/FAIL Portraits 800w/);
    expect(res.status).toBe(1);
    rmSync(root!, { recursive: true, force: true });
    res = run(fakeDist({ files: { "e.400.webp": 0 } }));
    expect(res.stdout).toContain("FAIL portrait file missing");
    expect(res.status).toBe(1);
    rmSync(root!, { recursive: true, force: true });
    res = run(fakeDist({ body: "" }));
    expect(res.stdout).toContain("FAIL Portraits 400w: none referenced");
    expect(res.status).toBe(1);
  });

  it("fails when dist/client/journey exists at all", () => {
    const dist = fakeDist();
    mkdirSync(join(dist, "dist/client/journey"));
    const res = run(dist);
    expect(res.stdout).toContain("FAIL journey directory should not exist: dist/client/journey");
    expect(res.status).toBe(1);
  });
});

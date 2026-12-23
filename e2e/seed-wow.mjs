// Puts a made-up character where the server looks for its saved copy, so /now has a panel to test.
// Loaded with `node --import` before the server (playwright.config.ts). Never use real answers
// here: Blizzard's terms allow keeping them for 30 days only.
import { mkdir, writeFile } from "node:fs/promises";
import sharp from "sharp";

const images = {};
async function image(key, width, height, background) {
  const source = sharp({ create: { width, height, channels: 3, background } });
  images[key] = (await source.webp().toBuffer()).toString("base64");
  return { key, width, height };
}

const item = async (id, slot, name, quality, rest = {}) => ({
  id,
  slot,
  name,
  quality,
  stats: ["+5 Agility"],
  enchants: [],
  effects: [],
  icon: await image(`00000000000000a${id}`, 56, 56, quality === "epic" ? "#3b2350" : "#1d3350"),
  ...rest,
});

const character = {
  name: "Champion Test Rogue",
  summary: "Level 60 Undead Rogue",
  guild: "Testers",
  talents: [
    { name: "Subtlety", points: 32 },
    { name: "Combat", points: 19 },
  ],
  stats: [
    { value: "5,000", label: "health" },
    { value: "15%", label: "crit" },
  ],
  professions: [{ name: "Mining", skill: 300 }],
  latest: "Test Rank",
  render: await image("00000000000000b0", 400, 600, "#2a2a2a"),
  items: await Promise.all([
    item(1, "Main Hand", "Test Dagger", "epic", {
      kind: "Dagger",
      enchants: ["Enchanted: Test"],
      effects: ["Chance on hit: tests the target for 5 sec."],
    }),
    item(2, "Off Hand", "Test Dirk", "rare"),
    item(3, "Head", "Test Hood", "epic", { set: "Test Set" }),
    item(4, "Chest", "A Test Tunic With a Long Name to Wrap", "uncommon"),
    item(5, "Ring 1", "Test Ring Without an Icon", "common", { icon: undefined }),
  ]),
};

const dir = process.env.WOW_CACHE_DIR;
await mkdir(dir, { recursive: true });
const snapshot = { version: 1, savedAt: Date.now(), character, images };
await writeFile(`${dir}/character.json`, JSON.stringify(snapshot));

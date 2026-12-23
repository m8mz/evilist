import { mkdtemp, readFile, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";
import { describe, expect, it, vi } from "vitest";
import { fetchSnapshot, SNAPSHOT_VERSION, type Snapshot } from "../src/lib/wow/blizzard";
import { toCharacter } from "../src/lib/wow/character";
import { createWowStore, MAX_AGE } from "../src/lib/wow/store";

// Made-up answers in Blizzard's shape. Never commit real ones: their terms allow 30 days.
const s = (display_string: string) => ({ display_string });
const gear = (type: string, name: string, extra = {}) => ({
  item: { id: name.length },
  slot: { type, name: type.toLowerCase() },
  name,
  quality: { type: "EPIC" },
  ...extra,
});
const answers = {
  profile: {
    name: "Test",
    surname: "Rogue",
    level: 60,
    race: { name: "Undead" },
    character_class: { name: "Rogue" },
    guild: { name: "Testers" },
    active_title: s("Champion {name}"),
  },
  equipment: {
    equipped_items: [
      gear("HEAD", "Test Hood", {
        item_subclass: { name: "Leather" },
        armor: { display: s("100 Armor") },
        stats: [{ display: s("+5 Agility") }],
        set: { item_set: { name: "Test Set" } },
      }),
      gear("SHIRT", "Test Shirt"),
      gear("TABARD", "Test Tabard"),
      gear("AMMO", "Test Arrow"),
      gear("OFF_HAND", "Test Dirk"),
      gear("MAIN_HAND", "Test Dagger", {
        weapon: { damage: s("1 - 2 Damage"), attack_speed: s("Speed 1.80"), dps: s("(1 dps)") },
        enchantments: [
          { ...s("Enchanted: Test"), enchantment_slot: { type: "PERMANENT" } },
          { ...s("Test Stone"), enchantment_slot: { type: "TEMPORARY" } },
          { ...s("Test Poison"), enchantment_slot: {} },
        ],
        spells: [{ description: "Chance on hit: tests." }],
      }),
    ],
  },
  statistics: {
    health: 5803,
    attack_power: 673,
    melee_crit: { value: 16.06 },
    dodge: { value: 22.4 },
  },
  specializations: {
    specialization_groups: [
      { specializations: [{ specialization_name: "Other", spent_points: 51 }] },
      {
        is_active: true,
        specializations: [
          { specialization_name: "Combat", spent_points: 19 },
          { specialization_name: "Empty", spent_points: 0 },
          { specialization_name: "Subtlety", spent_points: 32 },
        ],
      },
    ],
  },
  professions: {
    primaries: [{ profession: { name: "Mining" }, tiers: [{ skill_points: 300 }] }],
  },
  achievements: {
    recent_events: [
      { achievement: { name: "Older" }, timestamp: 1 },
      { achievement: { name: "Newest" }, timestamp: 2 },
    ],
  },
};

describe("toCharacter", () => {
  it("keeps what the panel shows, weapons first, without shirt, tabard and ammo", () => {
    const c = toCharacter(answers);
    expect(c).toMatchObject({
      name: "Champion Test Rogue",
      summary: "Level 60 Undead Rogue",
      guild: "Testers",
      latest: "Newest",
      talents: [
        { name: "Subtlety", points: 32 },
        { name: "Combat", points: 19 },
      ],
      professions: [{ name: "Mining", skill: 300 }],
    });
    expect(c.stats.map((x) => `${x.value} ${x.label}`)).toEqual([
      "5,803 health",
      "673 attack power",
      "16% crit",
      "22% dodge",
    ]);
    expect(c.items.map((item) => item.name)).toEqual(["Test Dagger", "Test Dirk", "Test Hood"]);
    expect(c.items[2]).toMatchObject({
      kind: "Leather",
      stats: ["100 Armor", "+5 Agility"],
      set: "Test Set",
    });
  });

  it("lists lasting enchants only, not poisons or sharpening stones", () => {
    expect(toCharacter(answers).items[0]!.enchants).toEqual(["Enchanted: Test"]);
  });

  it("leaves out an item in an unexpected shape, and keeps the rest", () => {
    const equipped_items = [
      { slot: "odd" },
      gear("RANGED", "Test Bow", { weapon: { damage: s("3 - 4 Damage") } }), // no speed or dps
    ];
    const { items } = toCharacter({ profile: answers.profile, equipment: { equipped_items } });
    expect(items.map((item) => [item.name, item.stats])).toEqual([["Test Bow", ["3 - 4 Damage"]]]);
  });

  it("leaves out what is missing, but needs the profile and the gear", () => {
    const bare = toCharacter({ profile: answers.profile, equipment: { equipped_items: [] } });
    expect(bare).toMatchObject({ stats: [], talents: [], professions: [], items: [] });
    expect(() => toCharacter({ profile: {}, equipment: answers.equipment })).toThrow();
    expect(() => toCharacter({ profile: answers.profile, equipment: undefined })).toThrow();
  });
});

const RENDER = "https://render.worldofwarcraft.com/x/main.png";
const ICON = "https://render.worldofwarcraft.com/x/icon.jpg";
const box = sharp({ create: { width: 40, height: 80, channels: 4, background: "#f00" } });
const canvas = await box
  .extend({ top: 60, bottom: 60, left: 80, right: 80, background: "#0000" })
  .png()
  .toBuffer();
const icon = await sharp({ create: { width: 56, height: 56, channels: 3, background: "#0f0" } })
  .jpeg()
  .toBuffer();

function blizzard(override: Record<string, () => Response> = {}) {
  const seen: { url: string; auth: string | null }[] = [];
  const routes: Record<string, () => Response> = {
    ...override,
    "/token": override["/token"] ?? (() => Response.json({ access_token: "tok" })),
    "/character-media":
      override["/character-media"] ??
      (() => Response.json({ assets: [{ key: "main-raw", value: RENDER }] })),
    "/media/item/": () => Response.json({ assets: [{ key: "icon", value: ICON }] }),
    [RENDER]: () => new Response(new Uint8Array(canvas)),
    [ICON]: () => new Response(new Uint8Array(icon)),
    ...Object.fromEntries(
      ["equipment", "statistics", "specializations", "professions", "achievements"].map((k) => [
        `/${k}?`,
        override[`/${k}?`] ?? (() => Response.json(answers[k as keyof typeof answers])),
      ]),
    ),
    "dnt-killme?": override["dnt-killme?"] ?? (() => Response.json(answers.profile)),
  };
  const fetcher = async (url: string, init: RequestInit = {}) => {
    seen.push({ url, auth: new Headers(init.headers).get("authorization") });
    const key = Object.keys(routes).find((part) => url.includes(part));
    return key ? routes[key]!() : new Response("", { status: 404 });
  };
  return { fetcher, seen };
}
const none = (status: number) => () => new Response("", { status });
const keys = { id: "me", secret: "hush" };

describe("fetchSnapshot", () => {
  it("saves the character with its picture, cropped, and its icons as WebP", async () => {
    const { fetcher, seen } = blizzard();
    const snap = (await fetchSnapshot({ ...keys, fetcher, now: () => 5 }))!;
    expect(snap).toMatchObject({ version: SNAPSHOT_VERSION, savedAt: 5 });
    expect(snap.character.render).toMatchObject({ width: 40, height: 80 });
    for (const item of snap.character.items) expect(snap.images[item.icon!.key]).toBeTruthy();
    const bytes = Buffer.from(snap.images[snap.character.render!.key]!, "base64");
    expect((await sharp(bytes).metadata()).format).toBe("webp");
    // The token goes to the API only, and never into the saved copy.
    for (const { url, auth } of seen) if (url.includes("render.")) expect(auth).toBeNull();
    expect(JSON.stringify(snap)).not.toMatch(/tok|hush/);
  });

  it("does without a picture Blizzard hasn't made, or one from an unknown host", async () => {
    const away = () =>
      Response.json({ assets: [{ key: "main-raw", value: "https://example.com/a.png" }] });
    for (const media of [none(404), away]) {
      const { fetcher, seen } = blizzard({ "/character-media": media });
      expect((await fetchSnapshot({ ...keys, fetcher }))!.character.render).toBeUndefined();
      expect(seen.some((r) => r.url.includes("example.com"))).toBe(false);
    }
  });

  it("returns null for a character that doesn't exist, and throws when Blizzard fails", async () => {
    const gone = blizzard({ "dnt-killme?": none(404) });
    expect(await fetchSnapshot({ ...keys, fetcher: gone.fetcher })).toBeNull();
    for (const [route, message] of [
      ["/token", "sign-in: 503"],
      ["/statistics?", "statistics: 503"],
    ]) {
      const { fetcher } = blizzard({ [route!]: none(503) });
      await expect(fetchSnapshot({ ...keys, fetcher })).rejects.toThrow(message);
    }
  });
});

describe("createWowStore", () => {
  const HOUR = 3_600_000;
  const snap = (savedAt: number, version = SNAPSHOT_VERSION) =>
    ({ version, savedAt, character: toCharacter(answers), images: {} }) satisfies Snapshot;
  const place = async (saved?: Snapshot | string) => {
    const file = join(await mkdtemp(join(tmpdir(), "wow-")), "sub", "character.json");
    if (saved) {
      const store = createWowStore({ file, load: async () => snap(0) });
      await store.refresh();
      await writeFile(file, typeof saved === "string" ? saved : JSON.stringify(saved));
    }
    return file;
  };
  const exists = (file: string) =>
    stat(file).then(
      () => true,
      () => false,
    );

  it("has nothing at first, then saves a copy that survives a restart", async () => {
    const file = await place();
    const store = createWowStore({ file, load: async () => snap(1), now: () => 1 });
    expect(await store.current()).toBeNull();
    await store.refresh();
    expect((await store.current())?.savedAt).toBe(1);
    expect(JSON.parse(await readFile(file, "utf8")).savedAt).toBe(1);
    expect((await createWowStore({ file, now: () => 2 }).current())?.savedAt).toBe(1);
  });

  it("keeps the old copy when a refresh fails, and logs why", async () => {
    const log = vi.fn();
    const load = async () => {
      throw new Error("profile: 503");
    };
    const store = createWowStore({ file: await place(snap(1)), load, now: () => 2, log });
    await store.refresh();
    expect((await store.current())?.savedAt).toBe(1);
    expect(log).toHaveBeenCalledWith("[wow] refresh failed: profile: 503");
  });

  it("deletes the copy after 30 days, and when the character is gone", async () => {
    const old = await place(snap(0));
    expect(await createWowStore({ file: old, now: () => MAX_AGE - 1 }).current()).not.toBeNull();
    expect(await createWowStore({ file: old, now: () => MAX_AGE }).current()).toBeNull();
    expect(await exists(old)).toBe(false);

    const gone = await place(snap(1));
    const store = createWowStore({ file: gone, load: async () => null, now: () => 2 });
    await store.refresh();
    expect(await store.current()).toBeNull();
    expect(await exists(gone)).toBe(false);
  });

  it("ignores a broken copy and one from an older version", async () => {
    for (const saved of ["{", snap(1, 0)]) {
      expect(await createWowStore({ file: await place(saved), now: () => 2 }).current()).toBeNull();
    }
  });

  it("asks Blizzard once an hour, one request at a time", async () => {
    vi.useFakeTimers({ toFake: ["setInterval", "Date"], now: 10 * HOUR });
    try {
      const load = vi.fn(async () => snap(Date.now()));
      const store = createWowStore({ file: await place(snap(10 * HOUR - 1000)), load });
      store.start();
      store.start();
      await store.current();
      expect(load).not.toHaveBeenCalled(); // the saved copy is a second old
      vi.advanceTimersByTime(HOUR);
      await vi.waitFor(async () =>
        expect((await store.current())?.savedAt).toBeGreaterThanOrEqual(11 * HOUR),
      );
      expect(load).toHaveBeenCalledTimes(1);
      // The copy is a moment younger than the timer, and the next check still counts it as stale.
      vi.advanceTimersByTime(HOUR);
      await vi.waitFor(() => expect(load).toHaveBeenCalledTimes(2));
      await store.refresh();
      load.mockClear();
      await Promise.all([store.refresh(), store.refresh()]);
      expect(load).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });
});

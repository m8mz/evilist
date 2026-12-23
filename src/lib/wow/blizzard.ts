// Fetches Marcus's WoW Forever character from Blizzard, images included, as one snapshot.
import { createHash } from "node:crypto";
import sharp, { type Sharp } from "sharp";
import { toCharacter, type WowCharacter, type WowImage } from "./character";

const TOKEN_URL = "https://oauth.battle.net/token";
const API = "https://us.api.blizzard.com";
const RENDER_HOST = "render.worldofwarcraft.com";
const TIMEOUT_MS = 15_000;
const RENDER_HEIGHT = 640;

export const WOW_SLUG = "dnt-killme";
/** Bump when WowCharacter changes shape: older saved copies are then ignored. */
export const SNAPSHOT_VERSION = 1;

export interface Snapshot {
  version: number;
  savedAt: number;
  character: WowCharacter;
  /** WebP bytes in base64, by image key. */
  images: Record<string, string>;
}

export type Fetcher = (url: string, init?: RequestInit) => Promise<Response>;

interface Options {
  id: string;
  secret: string;
  fetcher?: Fetcher;
  now?: () => number;
}

/** The snapshot, or null when Blizzard says the character doesn't exist. Throws on anything else. */
export async function fetchSnapshot({
  id,
  secret,
  fetcher = fetch,
  now = Date.now,
}: Options): Promise<Snapshot | null> {
  const images: Snapshot["images"] = {};

  /** Undefined on a 404 (they have no such thing); any other failure stops the refresh. */
  async function get(what: string, url: string, init: RequestInit = {}) {
    const res = await fetcher(url, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (res.status === 404) return undefined;
    if (!res.ok) throw new Error(`${what}: ${res.status}`);
    return res;
  }

  const login = await get("sign-in", TOKEN_URL, {
    method: "POST",
    headers: {
      Authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString("base64")}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: "grant_type=client_credentials",
  });
  const token = (await login?.json())?.access_token;
  if (typeof token !== "string") throw new Error("sign-in: no token");

  const api = async (what: string, path: string, namespace: string) =>
    (
      await get(what, `${API}${path}?namespace=${namespace}-forever-us&locale=en_US`, {
        headers: { Authorization: `Bearer ${token}` },
      })
    )?.json();
  const base = `/profile/wow/character/${WOW_SLUG}`;
  const part = (name: string) => api(name, `${base}/${name}`, "profile");

  const profile = await api("profile", base, "profile");
  if (!profile) return null;
  const [equipment, media, statistics, specializations, professions, achievements] =
    await Promise.all([
      part("equipment"),
      part("character-media"),
      part("statistics"),
      part("specializations"),
      part("professions"),
      part("achievements"),
    ]);
  const character = toCharacter({
    profile,
    equipment,
    statistics,
    specializations,
    professions,
    achievements,
  });

  /** Downloads one of Blizzard's images (never sending the token) and keeps it as WebP. */
  async function image(
    assets: { key: string; value: string }[] | undefined,
    name: string,
    shape: (source: Sharp) => Sharp,
  ): Promise<WowImage | undefined> {
    const url = assets?.find((asset) => asset.key === name)?.value;
    if (!url || !URL.canParse(url) || new URL(url).hostname !== RENDER_HOST) return undefined;
    const res = await get(name, url);
    if (!res) return undefined;
    const { data, info } = await shape(sharp(Buffer.from(await res.arrayBuffer())))
      .webp({ quality: 86 })
      .toBuffer({ resolveWithObject: true });
    const key = createHash("sha256").update(data).digest("hex").slice(0, 16);
    images[key] = data.toString("base64");
    return { key, width: info.width, height: info.height };
  }

  const [render, ...icons] = await Promise.all([
    // The figure fills a small part of a wide transparent canvas: crop to it.
    image(media?.assets, "main-raw", (source) =>
      source.trim().resize({ height: RENDER_HEIGHT, withoutEnlargement: true }),
    ),
    ...character.items.map(async (item) =>
      image(
        (await api("item icon", `/data/wow/media/item/${item.id}`, "static"))?.assets,
        "icon",
        (source) => source,
      ),
    ),
  ]);

  return {
    version: SNAPSHOT_VERSION,
    savedAt: now(),
    character: {
      ...character,
      render,
      items: character.items.map((item, i) => ({ ...item, icon: icons[i] })),
    },
    images,
  };
}

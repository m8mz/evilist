// Asks Blizzard what it has for Marcus's WoW Forever character, before anything is built on it.
//   node --env-file=.env scripts/check-wow.mjs
// Needs BLIZZARD_CLIENT_ID and BLIZZARD_CLIENT_SECRET. Prints a summary, never the credentials or
// the token, and saves the raw answers under .cache/wow/ (git-ignored; Blizzard's terms allow
// keeping them 30 days at most).
import { mkdir, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";

const TOKEN_URL = "https://oauth.battle.net/token";
const API = "https://us.api.blizzard.com";
const RENDER_HOST = "render.worldofwarcraft.com";
const TIMEOUT_MS = 15_000;

export const CHARACTER = "dnt-killme";
export const PARTS = [
  "profile",
  "equipment",
  "character-media",
  "statistics",
  "specializations",
  "professions",
  "achievements",
  "appearance",
  "titles",
];

const profileUrl = (part) => {
  const tail = part === "profile" ? "" : `/${part}`;
  return `${API}/profile/wow/character/${CHARACTER}${tail}?namespace=profile-forever-us&locale=en_US`;
};

/** Every request goes through here: a failure comes back as a status, never as a throw. */
async function ask(fetcher, url, init = {}) {
  try {
    const res = await fetcher(url, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) });
    return { status: res.status, res };
  } catch (error) {
    return { status: error?.name === "TimeoutError" ? "timed out" : "no connection" };
  }
}

async function askJson(fetcher, url, init) {
  const { status, res } = await ask(fetcher, url, init);
  if (status !== 200) return { status };
  try {
    return { status, body: await res.json() };
  } catch {
    return { status: "not JSON" };
  }
}

/**
 * Fetches everything. `fetcher` is passed in so the tests never touch the network.
 * @param {{ id: string, secret: string, fetcher?: (url: string, init?: RequestInit) => Promise<Response> }} options
 * @returns {Promise<{ login: any, parts: Record<string, any>, images: any[], icon?: any }>}
 */
export async function checkCharacter({ id, secret, fetcher = fetch }) {
  const login = await askJson(fetcher, TOKEN_URL, {
    method: "POST",
    headers: {
      Authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString("base64")}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: "grant_type=client_credentials",
  });
  if (!login.body?.access_token) return { login: login.status, parts: {}, images: [] };
  const auth = { headers: { Authorization: `Bearer ${login.body.access_token}` } };

  const parts = Object.fromEntries(
    await Promise.all(
      PARTS.map(async (part) => [part, await askJson(fetcher, profileUrl(part), auth)]),
    ),
  );

  const images = await Promise.all(
    (parts["character-media"].body?.assets ?? []).map(async ({ key, value }) => {
      if (!URL.canParse(value) || new URL(value).hostname !== RENDER_HOST) {
        return { key, status: "unexpected host" };
      }
      const { status, res } = await ask(fetcher, value);
      if (status !== 200) return { key, status };
      const bytes = (await res.arrayBuffer()).byteLength;
      return { key, status, type: res.headers.get("content-type"), kb: Math.round(bytes / 1024) };
    }),
  );

  // One item is enough to learn whether icons are available for Forever.
  const itemId = parts.equipment.body?.equipped_items?.[0]?.item?.id;
  const icon = itemId
    ? await askJson(
        fetcher,
        `${API}/data/wow/media/item/${itemId}?namespace=static-forever-us&locale=en_US`,
        auth,
      )
    : { status: "no item to try" };

  return { login: 200, parts, images, icon };
}

/** @param {{ login: any, parts: Record<string, any>, images: any[], icon?: any }} result */
export function describe({ login, parts, images, icon }) {
  if (login !== 200) {
    const why =
      login === 401 || login === 400 ? "the client ID or secret was not accepted" : `got: ${login}`;
    return [`Blizzard sign-in failed: ${why}.`];
  }
  const lines = ["Blizzard sign-in: ok", ""];
  for (const [part, { status }] of Object.entries(parts)) lines.push(`${part.padEnd(17)}${status}`);
  lines.push(`${"item icon".padEnd(17)}${icon.status}`);

  const who = parts.profile.body;
  if (who) {
    const facts = [
      who.level && `level ${who.level}`,
      who.race?.name,
      who.character_class?.name,
      who.faction?.name,
      who.guild?.name && `<${who.guild.name}>`,
      who.equipped_item_level && `item level ${who.equipped_item_level}`,
    ];
    lines.push("", `${who.name ?? CHARACTER}: ${facts.filter(Boolean).join(", ")}`);
    if (who.last_login_timestamp) {
      lines.push(`last login: ${new Date(who.last_login_timestamp).toISOString().slice(0, 10)}`);
    }
  } else if (parts.profile.status === 404) {
    lines.push(
      "",
      "No such character yet. It shows up at level 10, after logging out, and can take some hours.",
    );
  }

  const items = parts.equipment.body?.equipped_items ?? [];
  if (items.length) lines.push("");
  for (const item of items) {
    const slot = (item.slot?.name ?? "?").padEnd(12);
    lines.push(`${slot}${item.name} (${item.quality?.name ?? "?"}, ${item.level?.value ?? "?"})`);
  }
  if (images.length) lines.push("");
  for (const { key, status, type, kb } of images) {
    lines.push(`image ${key.padEnd(12)}${status}${type ? ` ${type}, ${kb} KB` : ""}`);
  }
  return lines;
}

async function main() {
  const { BLIZZARD_CLIENT_ID: id, BLIZZARD_CLIENT_SECRET: secret } = process.env;
  if (!id || !secret) {
    console.error("Add BLIZZARD_CLIENT_ID and BLIZZARD_CLIENT_SECRET to .env first.");
    process.exitCode = 1;
    return;
  }
  const result = await checkCharacter({ id, secret });
  console.log(describe(result).join("\n"));
  if (result.login !== 200) {
    process.exitCode = 1;
    return;
  }
  const dir = new URL("../.cache/wow/", import.meta.url);
  await mkdir(dir, { recursive: true });
  const saved = [...Object.entries(result.parts), ["item-icon", result.icon]];
  for (const [name, { body }] of saved) {
    if (body) await writeFile(new URL(`${name}.json`, dir), JSON.stringify(body, null, 2));
  }
  console.log("\nFull answers saved in .cache/wow/");
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();

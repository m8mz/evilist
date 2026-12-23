import { describe as suite, expect, it } from "vitest";
import { checkCharacter, describe, PARTS } from "../scripts/check-wow.mjs";

const SECRET = "very-secret";
const TOKEN = "token-123";
const json = (body: unknown, status = 200) => Response.json(body, { status });
const render = "https://render.worldofwarcraft.com/forever-us/character/1-main-raw.png";

/** A stand-in for Blizzard: answers by URL and keeps the requests it saw. */
function blizzard(answers: Record<string, () => Response>) {
  const seen: { url: string; auth: string | null }[] = [];
  const fetcher = async (url: string, init: RequestInit = {}) => {
    seen.push({ url, auth: new Headers(init.headers).get("authorization") });
    const key = Object.keys(answers).find((part) => url.includes(part));
    return key ? answers[key]!() : new Response("", { status: 404 });
  };
  return { fetcher, seen };
}

const working = {
  "/token": () => json({ access_token: TOKEN }),
  "/equipment": () =>
    json({
      equipped_items: [
        { item: { id: 7 }, slot: { name: "Head" }, name: "Test Hood", quality: { name: "Rare" } },
      ],
    }),
  "/character-media": () => json({ assets: [{ key: "main-raw", value: render }] }),
  "/media/item/7": () => json({ assets: [] }),
  "render.worldofwarcraft.com": () =>
    new Response(new Uint8Array(2048), { headers: { "content-type": "image/png" } }),
  "dnt-killme?": () => json({ name: "Dnt", level: 12, race: { name: "Orc" } }),
};

suite("check-wow", () => {
  it("reports the character, gear and picture, and never the credentials", async () => {
    const { fetcher, seen } = blizzard(working);
    const text = describe(await checkCharacter({ id: "me", secret: SECRET, fetcher })).join("\n");
    expect(text).toContain("Dnt: level 12, Orc");
    expect(text).toContain("Test Hood (Rare, ?)");
    expect(text).toMatch(/image main-raw\s+200 image\/png, 2 KB/);
    expect(text).toMatch(/statistics\s+404/);
    expect(text).not.toContain(SECRET);
    expect(text).not.toContain(TOKEN);
    expect(seen.some((r) => r.url.includes(SECRET) || r.url.includes(TOKEN))).toBe(false);
    expect(seen.filter((r) => r.url.includes("profile-forever-us"))).toHaveLength(PARTS.length);
  });

  it("sends the token to Blizzard's API only, never to an image address", async () => {
    const { fetcher, seen } = blizzard({
      ...working,
      "/character-media": () =>
        json({
          assets: [
            { key: "main-raw", value: render },
            { key: "odd", value: "https://example.com/x.png" },
          ],
        }),
    });
    const { images } = await checkCharacter({ id: "me", secret: SECRET, fetcher });
    expect(images[1]).toEqual({ key: "odd", status: "unexpected host" });
    expect(seen.some((r) => r.url.includes("example.com"))).toBe(false);
    expect(seen.find((r) => r.url === render)!.auth).toBeNull();
  });

  it("explains a refused key, a missing character and a dead connection", async () => {
    const refused = blizzard({ "/token": () => json({}, 401) });
    const why = describe(await checkCharacter({ id: "a", secret: "b", fetcher: refused.fetcher }));
    expect(why).toEqual(["Blizzard sign-in failed: the client ID or secret was not accepted."]);
    expect(refused.seen).toHaveLength(1);

    const missing = blizzard({ "/token": working["/token"] });
    const none = describe(await checkCharacter({ id: "a", secret: "b", fetcher: missing.fetcher }));
    expect(none.join("\n")).toContain("No such character yet");

    const down = async () => {
      throw new TypeError("fetch failed");
    };
    const dead = describe(await checkCharacter({ id: "a", secret: "b", fetcher: down }));
    expect(dead).toEqual(["Blizzard sign-in failed: got: no connection."]);
  });
});

// The character's picture and item icons, from the saved copy. Visitors never contact Blizzard.
import type { APIRoute } from "astro";
import { wow } from "../../lib/wow";

export const prerender = false;

export const GET: APIRoute = async ({ params }) => {
  const key = /^([0-9a-f]{16})\.webp$/.exec(params.image ?? "")?.[1];
  const data = key && (await wow.current())?.images[key];
  if (!data) return new Response("Not found", { status: 404 });
  return new Response(Buffer.from(data, "base64"), {
    // A day, well inside the 30 that Blizzard allows. The name changes whenever the image does.
    headers: { "content-type": "image/webp", "cache-control": "public, max-age=86400" },
  });
};

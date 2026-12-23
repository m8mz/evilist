// The site's one character store, wired to the environment. Server only.
import { join } from "node:path";
import { BLIZZARD_CLIENT_ID, BLIZZARD_CLIENT_SECRET, WOW_CACHE_DIR } from "astro:env/server";
import { fetchSnapshot } from "./blizzard";
import { createWowStore } from "./store";

const id = BLIZZARD_CLIENT_ID;
const secret = BLIZZARD_CLIENT_SECRET;

export const wow = createWowStore({
  file: join(WOW_CACHE_DIR, "character.json"),
  load: id && secret ? () => fetchSnapshot({ id, secret }) : undefined,
});

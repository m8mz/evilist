// Keeps one saved copy of the character: in memory for the pages, on disk for restarts. Visitors
// only ever read the copy; the hourly refresh runs in the background.
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { SNAPSHOT_VERSION, type Snapshot } from "./blizzard";

const HOUR = 60 * 60 * 1000;
/** Under an hour, because a copy is saved some seconds after the check that asked for it. */
const STALE = 50 * 60 * 1000;
/** Blizzard's API terms: keep data for 30 days at most. */
export const MAX_AGE = 30 * 24 * HOUR;

interface Options {
  file: string;
  /** Missing when there is no API key: a saved copy still shows until it expires. */
  load?: () => Promise<Snapshot | null>;
  now?: () => number;
  log?: (message: string) => void;
}

export function createWowStore({ file, load, now = Date.now, log = console.error }: Options) {
  let copy: Snapshot | null = null;
  let opened: Promise<void> | undefined;
  let running: Promise<void> | undefined;
  let timer: NodeJS.Timeout | undefined;

  const open = () =>
    (opened ??= readFile(file, "utf8")
      .then((text) => {
        const saved = JSON.parse(text) as Snapshot;
        if (saved.version === SNAPSHOT_VERSION) copy = saved;
      })
      .catch(() => {})); // no copy yet, or an unreadable one: the next refresh replaces it

  async function forget() {
    copy = null;
    await rm(file, { force: true });
  }

  async function current(): Promise<Snapshot | null> {
    await open();
    if (copy && now() - copy.savedAt >= MAX_AGE) await forget();
    return copy;
  }

  async function update() {
    if (!load) return;
    try {
      const fresh = await load();
      if (!fresh) return await forget(); // the character is gone, so its data has to go too
      copy = fresh;
      await mkdir(dirname(file), { recursive: true });
      // Written aside, then swapped in: a crash never leaves half a file.
      await writeFile(`${file}.tmp`, JSON.stringify(fresh));
      await rename(`${file}.tmp`, file);
    } catch (error) {
      log(`[wow] refresh failed: ${error instanceof Error ? error.message : "unknown"}`);
    }
  }

  const refresh = () => (running ??= update().finally(() => (running = undefined)));

  async function tick() {
    const saved = await current();
    if (!saved || now() - saved.savedAt >= STALE) await refresh();
  }

  return {
    current,
    refresh,
    /** Safe to call on every request: only the first call starts the hourly refresh. */
    start() {
      if (timer) return;
      timer = setInterval(() => void tick(), HOUR);
      timer.unref();
      void tick();
    },
  };
}

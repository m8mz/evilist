import { test, expect, type Page } from "@playwright/test";

test.describe("hero", () => {
  test("introduces Marcus, his story and two actions", async ({ page }) => {
    await page.goto("/");
    const hero = page.locator(".hero");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Marcus Hancock-Gaillard");
    await expect(hero.locator(".hero__role")).toHaveText("Sr. Systems Architect, Mesa, Arizona");
    await expect(hero.locator(".hero__headline")).toHaveText(
      /^\s*I started on the phones\.\s+Now I keep hundreds of banking websites online\.\s*$/,
    );
    await expect(page.getByRole("link", { name: "See the journey" })).toHaveAttribute(
      "href",
      "#journey",
    );
    await expect(page.getByRole("link", { name: "Read the resume" })).toHaveAttribute(
      "href",
      "/resume",
    );
  });

  test("sets the headline in three lines, inside its column", async ({ page }) => {
    await page.goto("/");
    await page.evaluate(() => document.fonts.ready);
    const lines = await page.locator(".hero__headline").evaluate((el) => {
      const { lineHeight } = getComputedStyle(el);
      return el.getBoundingClientRect().height / parseFloat(lineHeight);
    });
    expect(Math.round(lines)).toBe(3);
  });

  test("shows both actions on the first screen", async ({ page }) => {
    await page.goto("/");
    const box = (await page.locator(".hero__actions").boundingBox())!;
    expect(box.y + box.height).toBeLessThanOrEqual(page.viewportSize()!.height);
  });

  for (const width of [0, 960]) {
    test(`splits the hero like tmux, and no copy crosses the divider${width ? ` (${width}px)` : ""}`, async ({
      page,
    }, info) => {
      if (width) {
        test.skip(info.project.name !== "desktop", "one extra width, on desktop");
        await page.setViewportSize({ width, height: 900 });
      }
      await page.goto("/");
      const net = (await page.locator(".hero__pane--net").boundingBox())!;
      const sideBySide = page.viewportSize()!.width >= 960;
      for (const sel of [".hero__headline", ".hero__pitch", ".hero__actions"]) {
        const box = (await page.locator(sel).boundingBox())!;
        if (sideBySide) expect(box.x + box.width, sel).toBeLessThanOrEqual(net.x + 1);
        else expect(box.y + box.height, sel).toBeLessThanOrEqual(net.y + 1);
      }
      const portrait = (await page.locator(".hero__portrait").boundingBox())!;
      if (sideBySide) expect(portrait.x).toBeGreaterThanOrEqual(net.x);
      else expect(portrait.y).toBeGreaterThanOrEqual(net.y);
    });
  }

  test("frames the portrait as a terminal window with the S+ chip", async ({ page }) => {
    await page.goto("/");
    const frame = page.locator(".hero .term");
    await expect(frame.locator(".term__title")).toHaveText("marcus@evilist:~");
    await expect(frame.getByRole("img", { name: "S+ rank: Sr. Systems Architect" })).toHaveCount(1);
    await expect(page.locator(".hero .seal")).toHaveCount(0);
  });

  test("keeps the portrait's LCP hints and intrinsic size", async ({ page }) => {
    await page.goto("/");
    const img = page.locator(".hero img");
    await expect(img).toHaveAttribute("loading", "eager");
    await expect(img).toHaveAttribute("fetchpriority", "high");
    await expect(img).toHaveAttribute("width", /^\d+$/);
    await expect(img).toHaveAttribute("height", /^\d+$/);
  });
});

test.describe("failover drill", () => {
  const drill = (page: Page) => page.locator("[data-failover]");
  const status = (page: Page, part: string) => page.locator(`[data-status="${part}"]`);

  test("moves traffic to the second datacenter and back, one press each", async ({ page }) => {
    await page.goto("/");
    await expect(drill(page)).toHaveAttribute("data-ready", "");
    await expect(status(page, "dc1")).toHaveText("serving");
    await page.getByRole("button", { name: "Cut the power" }).click();
    await expect(status(page, "dc1")).toHaveText("down");
    await expect(drill(page)).toHaveAttribute("data-state", "standby");
    await expect(status(page, "dc2")).toHaveText("serving");
    await expect(status(page, "sites")).toHaveText("online");
    await expect(page.locator("[data-failover-log] li")).toHaveCount(5);
    await expect(page.locator(".drill__flow--dc1")).toHaveCSS("opacity", "0");
    await expect(page.locator(".drill__flow--dc2")).toHaveCSS("opacity", "1");
    await page.getByRole("button", { name: "Restore power" }).click();
    await expect(drill(page)).toHaveAttribute("data-state", "primary");
    await expect(status(page, "dc1")).toHaveText("serving");
  });

  test("answers a press part way through, and never moves the page", async ({ page }) => {
    await page.goto("/");
    await expect(drill(page)).toHaveAttribute("data-ready", "");
    const height = () => page.evaluate(() => document.documentElement.scrollHeight);
    await drill(page).scrollIntoViewIfNeeded();
    const before = await height();
    const button = page.locator("[data-drill-power] button");
    await button.click();
    await button.click();
    await expect(drill(page)).toHaveAttribute("data-state", "restoring");
    await expect(page.locator("[data-failover-log] li")).toHaveCount(5);
    await expect(drill(page)).toHaveAttribute("data-state", "primary");
    await button.click();
    await expect(page.locator("[data-failover-log] li")).toHaveCount(5);
    expect(await height()).toBe(before);
  });

  test("stops an attack at the edge while a datacenter is down", async ({ page }) => {
    await page.goto("/");
    await expect(drill(page)).toHaveAttribute("data-ready", "");
    const height = () => page.evaluate(() => document.documentElement.scrollHeight);
    const before = await height();
    const blocked = async () => Number((await status(page, "waf").innerText()).replace(/,/g, ""));
    const start = await blocked();
    await page.getByRole("button", { name: "Attack it" }).click();
    await page.getByRole("button", { name: "Cut the power" }).click();
    await expect(status(page, "edge")).toHaveText("under attack");
    await expect(drill(page)).toHaveAttribute("data-state", "standby");
    await expect(page.locator("[data-catching]")).toHaveCount(3);
    await expect(status(page, "sites")).toHaveText("online");
    expect(await blocked()).toBeGreaterThan(start);
    expect(await height()).toBe(before);
    await page.getByRole("button", { name: "Stop attack" }).click();
    await expect(status(page, "edge")).toHaveText("filtering");
    await expect(page.locator("[data-catching]")).toHaveCount(0);
    await expect(status(page, "dc2")).toHaveText("serving"); // the other switch is untouched
    const settled = await blocked();
    await page.waitForTimeout(700);
    expect(await blocked()).toBe(settled);
  });

  test("keeps the packets still under reduced motion", async ({ page }, info) => {
    test.skip(info.project.name !== "reduced-motion", "reduced-motion project only");
    await page.goto("/");
    await expect(page.locator(".drill__packet").first()).toBeHidden();
  });
});

test.describe("portrait tilt", () => {
  test.beforeEach(({}, info) => {
    test.skip(!["desktop", "reduced-motion"].includes(info.project.name), "fine pointers only");
  });

  test("tilts toward the cursor, springs back when it leaves, and never under reduced motion", async ({
    page,
  }, info) => {
    await page.goto("/");
    const portrait = page.locator("[data-tilt]");
    const transform = () => portrait.evaluate((el) => getComputedStyle(el).transform);
    const hero = (await page.locator(".hero").boundingBox())!;
    await page.mouse.move(hero.x + 40, hero.y + 40, { steps: 4 });
    if (info.project.name === "reduced-motion") {
      await page.waitForTimeout(800);
      expect(await transform()).toBe("none");
      return;
    }
    await expect.poll(transform).toMatch(/^matrix3d\(/);
    await page.mouse.move(hero.x + 10, 10); // onto the header: the pointer leaves the hero
    await expect.poll(transform).toMatch(/^(none|matrix\(1, 0, 0, 1, 0, 0\))$/);
  });
});

test.describe("off the clock", () => {
  test("shows the games, the anime and the lifting, with a link to /now", async ({ page }) => {
    await page.goto("/");
    const block = page.locator("#off-the-clock");
    await expect(block.getByRole("heading", { level: 3 })).toHaveText([
      "Playing",
      "Watching",
      "Lifting",
    ]);
    await expect(block.getByRole("img", { name: "Illustrative training rhythm" })).toBeVisible();
    await expect(block.getByRole("link")).toHaveAttribute("href", "/now");
  });
});

test.describe("stack network", () => {
  const sources = "[data-net-source].is-on";
  const labels = `${sources} .net__label`;

  /** Spots in the web beside and around the portrait, in screen coordinates. */
  const spots = async (page: Page) => {
    const pane = (await page.locator("[data-network]").boundingBox())!;
    const photo = (await page.locator(".hero__portrait").boundingBox())!;
    const right =
      (photo.x + photo.width + Math.min(pane.x + pane.width, page.viewportSize()!.width)) / 2;
    const above = (Math.max(pane.y, 64) + photo.y) / 2;
    return [
      { x: right, y: photo.y + 40 },
      { x: right, y: photo.y + photo.height / 2 },
      { x: photo.x + photo.width / 2, y: above },
      { x: photo.x + 20, y: above },
    ];
  };

  test.describe("under a mouse", () => {
    test.beforeEach(({}, info) => {
      test.skip(!["desktop", "reduced-motion"].includes(info.project.name), "needs a mouse");
    });

    test("shows several topics around the cursor, new ones as it moves", async ({ page }, info) => {
      test.skip(info.project.name !== "reduced-motion", "no pulses, so only the cursor's topics");
      await page.goto("/");
      const seen: string[] = [];
      for (const { x, y } of await spots(page)) {
        await page.mouse.move(x, y, { steps: 3 });
        // The page answers on its next frame; until then the last spot's topics are still up.
        await page.evaluate(
          () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
        );
        await expect(page.locator(sources)).toHaveCount(1);
        const topics = await page.locator(labels).allTextContents();
        expect(topics.length).toBeGreaterThan(0);
        expect(new Set(topics).size, "no topic twice at once").toBe(topics.length);
        seen.push(...topics);
      }
      expect(new Set(seen).size).toBe(seen.length);
      expect(seen.length).toBeGreaterThan(6);
      await page.mouse.move(200, 10); // onto the header
      await expect(page.locator(sources)).toHaveCount(0);
    });

    test("still follows the cursor after a resize", async ({ page }) => {
      await page.goto("/");
      await page.setViewportSize({ width: 1180, height: 820 });
      // Viewport units (the pane's 100vw edge) can lag a resize until the next frame is drawn.
      await page.evaluate(
        () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
      );
      const [, , above] = await spots(page);
      await page.mouse.move(above!.x, above!.y, { steps: 3 });
      await expect(page.locator(sources)).not.toHaveCount(0);
    });

    test("keeps the cursor's node lit while pulses come and go", async ({ page }, info) => {
      test.skip(info.project.name === "reduced-motion", "no pulses under reduced motion");
      await page.goto("/");
      const [spot] = await spots(page);
      await page.mouse.move(spot!.x, spot!.y, { steps: 3 });
      // Only the cursor's node brings topics around it, so it is the one with the most.
      const held = () =>
        page.evaluate((sources) => {
          const all = [...document.querySelectorAll<SVGGElement>(sources)];
          const most = all.sort(
            (a, b) =>
              b.querySelectorAll(".net__label").length - a.querySelectorAll(".net__label").length,
          )[0];
          return most?.dataset.netSource;
        }, sources);
      const id = await held();
      expect(id).toBeDefined();
      await page.waitForTimeout(3200); // longer than a pulse (2600ms)
      expect(await held()).toBe(id);
    });
  });

  for (const width of [1152, 1440, 1920]) {
    test(`keeps every topic on screen, off the portrait and apart (${width}px)`, async ({
      page,
    }, info) => {
      test.skip(info.project.name !== "desktop", "three widths, on desktop");
      await page.setViewportSize({ width, height: 900 });
      await page.goto("/");
      const seen = new Set<string>();
      for (const spot of [...(await spots(page)), ...(await spots(page))]) {
        await page.mouse.move(spot.x, spot.y, { steps: 3 });
        await page.waitForTimeout(700);
        const problems = await page.evaluate((labels) => {
          const photo = document.querySelector(".hero__portrait")!.getBoundingClientRect();
          const shown = [...document.querySelectorAll(labels)].map(
            (el) => [el.textContent!, el.getBoundingClientRect()] as const,
          );
          const meet = (a: DOMRect, b: DOMRect) =>
            a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
          return {
            topics: shown.map(([name]) => name),
            bad: shown
              .filter(
                ([, box], i) =>
                  box.left < 0 ||
                  box.top < 0 ||
                  box.right > innerWidth ||
                  box.bottom > innerHeight ||
                  meet(box, photo) ||
                  shown.some(([, other], j) => i !== j && meet(box, other)),
              )
              .map(([name]) => name),
          };
        }, labels);
        expect(problems.bad).toEqual([]);
        problems.topics.forEach((topic) => seen.add(topic));
      }
      expect(seen.size).toBeGreaterThan(12);
    });
  }

  test("pulses on its own when left alone, but never under reduced motion", async ({
    page,
  }, info) => {
    await page.goto("/");
    // Pulses only light nodes on screen; on phones the pane starts below the fold.
    await page.locator("[data-network]").evaluate((el) => {
      const bottom = el.getBoundingClientRect().bottom;
      if (bottom > innerHeight) scrollBy({ top: bottom - innerHeight, behavior: "instant" });
    });
    const lit = page.locator(sources);
    if (info.project.name === "reduced-motion") {
      await page.waitForTimeout(4000);
      await expect(lit).toHaveCount(0);
    } else {
      await expect(lit).not.toHaveCount(0, { timeout: 5000 });
      await page.waitForTimeout(3000);
      const count = await lit.count();
      expect(count).toBeGreaterThan(0);
      expect(count).toBeLessThanOrEqual(5);
    }
  });
});

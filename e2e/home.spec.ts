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
  interface Dot {
    id: string;
    x: number;
    y: number;
  }

  /**
   * Labelled nodes the network may light, by scripts/stack-network.ts's rule: the dot is inside
   * the visible pane (inset 4px) and clear of the portrait (+8px). `slack` px on top of both
   * leaves out a node that the portrait's tilt could cover while the cursor moves.
   */
  const eligibleNodes = (page: Page, slack = 0): Promise<Dot[]> =>
    page.evaluate((slack) => {
      const pane = document.querySelector("[data-network]")!.getBoundingClientRect();
      const photo = document.querySelector(".hero__portrait")!.getBoundingClientRect();
      const inset = 4 + slack;
      const margin = 8 + slack;
      const dots = [];
      for (const g of document.querySelectorAll<SVGGElement>(".net__node--labelled")) {
        const r = g.querySelector("circle")!.getBoundingClientRect();
        const x = r.x + r.width / 2;
        const y = r.y + r.height / 2;
        const inPane =
          x >= Math.max(pane.left, 0) + inset &&
          x <= Math.min(pane.right, innerWidth) - inset &&
          y >= Math.max(pane.top, 0) + inset &&
          y <= Math.min(pane.bottom, innerHeight) - inset;
        const underPhoto =
          x >= photo.left - margin &&
          x <= photo.right + margin &&
          y >= photo.top - margin &&
          y <= photo.bottom + margin;
        if (inPane && !underPhoto) dots.push({ id: g.dataset.netNode!, x, y });
      }
      return dots;
    }, slack);

  /** The first node the cursor can light, clear of the tilt's reach. */
  const visibleNode = async (page: Page): Promise<Dot> => {
    const [node] = await eligibleNodes(page, 4);
    if (!node) throw new Error("no labelled node on screen");
    return node;
  };

  test.describe("under a mouse", () => {
    test.beforeEach(({}, info) => {
      test.skip(!["desktop", "reduced-motion"].includes(info.project.name), "needs a mouse");
    });

    test("lights the node under the cursor with its neighbours, and clears when it leaves", async ({
      page,
    }) => {
      await page.goto("/");
      const node = await visibleNode(page);
      await page.mouse.move(node.x, node.y, { steps: 3 });
      await expect(page.locator(`[data-net-node="${node.id}"]`)).toHaveClass(/is-source/);
      expect(await page.locator(".net__node.is-lit").count()).toBeGreaterThan(1);
      expect(await page.locator(".net__edge.is-lit").count()).toBeGreaterThan(0);
      await page.mouse.move(node.x, 10); // onto the header
      await expect(page.locator(".net__node.is-lit")).toHaveCount(0);
    });

    test("still finds the node after a resize", async ({ page }) => {
      await page.goto("/");
      await page.setViewportSize({ width: 1180, height: 820 });
      // Viewport units (the pane's 100vw edge) can lag a resize until the next frame is drawn.
      await page.evaluate(
        () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
      );
      const node = await visibleNode(page);
      await page.mouse.move(node.x, node.y, { steps: 3 });
      await expect(page.locator(`[data-net-node="${node.id}"]`)).toHaveClass(/is-source/);
    });

    test("keeps a hovered node lit when an idle pulse was running", async ({ page }, info) => {
      test.skip(info.project.name === "reduced-motion", "no pulses under reduced motion");
      await page.goto("/");
      const pulsing = page.locator(".net__node.is-source");
      // Up to two pulses can be live at once; any one of them will do.
      await expect(pulsing).not.toHaveCount(0, { timeout: 7000 });
      // The pulse only lights nodes the visitor can see, so its dot is there to hover.
      const node = await pulsing.first().evaluate((g: SVGGElement) => {
        const r = g.querySelector("circle")!.getBoundingClientRect();
        return { id: g.dataset.netNode!, x: r.x + r.width / 2, y: r.y + r.height / 2 };
      });
      await page.mouse.move(node.x, node.y, { steps: 3 });
      const source = page.locator(`[data-net-node="${node.id}"]`);
      await expect(source).toHaveClass(/is-source/);
      await page.waitForTimeout(1800); // longer than PULSE_HOLD_MS (1400ms)
      await expect(source).toHaveClass(/is-source/);
    });

    test("never lights a node hidden under the portrait", async ({ page }, info) => {
      test.skip(info.project.name !== "desktop", "one width");
      await page.goto("/");
      const photo = (await page.locator(".hero__portrait").boundingBox())!;
      await page.mouse.move(photo.x + photo.width / 2, photo.y + photo.height / 2, { steps: 3 });
      await page.waitForTimeout(400);
      const covered = await page.evaluate(() => {
        const photo = document.querySelector(".hero__portrait")!.getBoundingClientRect();
        return [...document.querySelectorAll<SVGGElement>(".net__node.is-source")]
          .filter((g) => {
            const r = g.querySelector("circle")!.getBoundingClientRect();
            const x = r.x + r.width / 2;
            const y = r.y + r.height / 2;
            return x >= photo.left && x <= photo.right && y >= photo.top && y <= photo.bottom;
          })
          .map((g) => g.dataset.netNode);
      });
      expect(covered).toEqual([]);
    });

    for (const width of [1152, 1440]) {
      test(`keeps each label on screen and off the portrait (${width}px)`, async ({
        page,
      }, info) => {
        test.skip(info.project.name !== "desktop", "two widths, on desktop");
        await page.setViewportSize({ width, height: 900 });
        await page.goto("/");
        await page.evaluate(() => document.fonts.ready);
        const nodes = await eligibleNodes(page, 4);
        expect(nodes.length).toBeGreaterThanOrEqual(3);
        let shown = 0;
        for (const node of nodes) {
          await page.mouse.move(node.x, node.y, { steps: 3 });
          const source = page.locator(`[data-net-node="${node.id}"]`);
          await expect(source).toHaveClass(/is-source/);
          // A label with no room on either side stays hidden.
          if ((await source.getAttribute("class"))!.includes("is-unlabelled")) continue;
          const label = source.locator(".net__label");
          await expect(label).toHaveCSS("opacity", "1");
          const box = (await label.boundingBox())!;
          const photo = (await page.locator(".hero__portrait").boundingBox())!;
          const name = (await label.textContent())!;
          const clear =
            box.x >= photo.x + photo.width ||
            box.x + box.width <= photo.x ||
            box.y >= photo.y + photo.height ||
            box.y + box.height <= photo.y;
          expect(clear, `${name} clears the portrait`).toBe(true);
          expect(box.x, name).toBeGreaterThanOrEqual(0);
          expect(box.y, name).toBeGreaterThanOrEqual(0);
          expect(box.x + box.width, name).toBeLessThanOrEqual(width);
          expect(box.y + box.height, name).toBeLessThanOrEqual(900);
          shown++;
        }
        expect(shown).toBeGreaterThanOrEqual(3);
      });
    }
  });

  test("pulses on its own when left alone, but never under reduced motion", async ({
    page,
  }, info) => {
    await page.goto("/");
    // Pulses only light nodes on screen; on phones the pane starts below the fold.
    await page.locator("[data-network]").evaluate((el) => {
      const bottom = el.getBoundingClientRect().bottom;
      if (bottom > innerHeight) scrollBy({ top: bottom - innerHeight, behavior: "instant" });
    });
    const lit = page.locator(".net__node.is-source");
    if (info.project.name === "reduced-motion") {
      await page.waitForTimeout(6000);
      await expect(lit).toHaveCount(0);
    } else {
      // One pulse every 1.25 s, up to two live at once: never none for long, never more than two.
      await expect(lit).not.toHaveCount(0, { timeout: 7000 });
      expect(await lit.count()).toBeLessThanOrEqual(2);
      await page.waitForTimeout(3000);
      expect(await lit.count()).toBeLessThanOrEqual(2);
    }
  });
});

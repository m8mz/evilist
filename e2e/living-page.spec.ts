import { test, expect } from "@playwright/test";

// The hero's website windows and the cable that lights as the page scrolls.
const ports = "[data-cable-port]";
const lit = "[data-cable-port].is-on";

test("the cable lights with the scroll, plugs in at the end, and goes back", async ({
  page,
}, info) => {
  test.skip(info.project.name === "reduced-motion", "covered by the reduced-motion test below");
  await page.goto("/");
  await expect(page.locator("[data-cable]")).toHaveAttribute("data-ready", "");
  await expect(page.locator(lit)).toHaveCount(0);

  // One port per section, and the socket the cable ends in.
  const count = (await page.locator("main > .band").count()) + 1;
  await expect(page.locator(ports)).toHaveCount(count);

  await page.locator("#work").evaluate((el) => el.scrollIntoView({ behavior: "instant" }));
  await expect.poll(() => page.locator(lit).count()).toBeGreaterThan(1);
  expect(await page.locator(lit).count()).toBeLessThan(count);

  await page.evaluate(() => scrollTo({ top: document.body.scrollHeight, behavior: "instant" }));
  await expect(page.locator(lit)).toHaveCount(count);

  await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
  await expect(page.locator(lit)).toHaveCount(0);
});

test("the cable never covers or widens anything", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("[data-cable]")).toHaveAttribute("data-ready", "");
  const result = await page.evaluate(() => ({
    events: getComputedStyle(document.querySelector("[data-cable]")!).pointerEvents,
    overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
  }));
  expect(result).toEqual({ events: "none", overflow: 0 });
});

test("the cable follows the page when it changes size", async ({ page }) => {
  await page.goto("/");
  const jacket = page.locator("[data-cable-jacket]");
  await expect(jacket).toHaveAttribute("d", /^M/);
  const before = await jacket.getAttribute("d");
  await page.setViewportSize({ width: 600, height: 800 });
  await expect.poll(() => jacket.getAttribute("d")).not.toBe(before);
});

test("a hit knocks websites out, and they come back by themselves", async ({ page }, info) => {
  test.skip(info.project.name === "reduced-motion", "covered by the reduced-motion test below");
  await page.goto("/");
  const status = page.locator("[data-sites-status]");
  await expect(status).toHaveText("all online");
  await page.waitForFunction(
    () => document.querySelector<HTMLCanvasElement>("[data-sites]")!.width !== 300,
  );
  await page.evaluate(() => {
    const box = document.querySelector("[data-sites]")!.getBoundingClientRect();
    document.querySelector("[data-hero]")!.dispatchEvent(
      new PointerEvent("pointerdown", {
        bubbles: true,
        clientX: box.left + 30,
        clientY: box.bottom - 20,
      }),
    );
  });
  await expect(status).toHaveText(/\d+ down, coming back/);
  await expect(status).toHaveText("all online");
});

test("with reduced motion the cable is simply on", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  // One port per section, and the socket the cable ends in.
  const count = (await page.locator("main > .band").count()) + 1;
  await expect(page.locator(lit)).toHaveCount(count);
  await expect(page.locator("[data-cable-head]")).toBeHidden();
  await expect(page.locator(".hero__sites")).toBeHidden();
});

import { test, expect } from "@playwright/test";

// Visual regression baselines. Tagged @visual: run locally with `pnpm test:visual`
// (baselines are macOS renders; CI on Linux renders fonts differently, so CI skips these).
// After an intentional design change: `pnpm test:visual --update-snapshots`, review, commit.

const pages = [
  { name: "home", path: "/", fullPage: false },
  { name: "now", path: "/now", fullPage: true },
  { name: "resume", path: "/resume", fullPage: true },
  { name: "contact", path: "/contact", fullPage: false },
  { name: "notes", path: "/notes", fullPage: false },
  { name: "note", path: "/notes/ten-years-t1-to-architect", fullPage: false },
  { name: "not-found", path: "/definitely-missing", fullPage: false },
];

test.describe("visual regression @visual", () => {
  test.beforeEach(async ({ page }, info) => {
    test.skip(!["desktop", "iphone-15"].includes(info.project.name), "two baselines per page");
    // The htop drift and the network's idle pulses run on setInterval: stubbing it freezes both
    // at their static render.
    await page.addInitScript(() => {
      window.setInterval = (() => 0) as unknown as typeof window.setInterval;
      // Clips would never match a baseline; refusing play() keeps each rank on its still.
      HTMLMediaElement.prototype.play = () =>
        Promise.reject(new DOMException("frozen", "NotAllowedError"));
    });
  });

  for (const { name, path, fullPage } of pages) {
    test(name, async ({ page }) => {
      await page.goto(path);
      await page.evaluate(() => document.fonts.ready);
      // LogBars stream in on scroll; show every row settled, then return to the top.
      for (const bars of await page.locator("[data-log-bars]:visible").all()) {
        await bars.scrollIntoViewIfNeeded();
        await expect(bars.locator(".log-bars__bar:not(.is-live)")).toHaveCount(0);
      }
      await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
      await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
      await expect(page).toHaveScreenshot(`${name}.png`, {
        fullPage,
        animations: "disabled",
        maxDiffPixelRatio: 0.01,
        threshold: 0.02, // per-pixel color tolerance: catch token-level color shifts
      });
    });
  }

  test("hero copy (catches headline re-wraps)", async ({ page }) => {
    await page.goto("/");
    await page.evaluate(() => document.fonts.ready);
    await expect(page.locator(".hero__copy")).toHaveScreenshot("hero-copy.png", {
      animations: "disabled",
      maxDiffPixelRatio: 0.01,
      threshold: 0.02,
    });
  });

  test("rack band (catches the crop and the scrim)", async ({ page }) => {
    await page.goto("/");
    const band = page.locator(".parallax");
    // Centred in the viewport, the band sits at progress ½: the image is at rest.
    await band.evaluate((el: HTMLElement) =>
      scrollTo({
        top: el.getBoundingClientRect().top + scrollY - (innerHeight - el.offsetHeight) / 2,
        behavior: "instant",
      }),
    );
    await expect
      .poll(() =>
        band.locator("img").evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0),
      )
      .toBe(true);
    await expect(band).toHaveScreenshot("rack-band.png", {
      animations: "disabled",
      maxDiffPixelRatio: 0.01,
      threshold: 0.02,
    });
  });

  for (const [rank, index] of [
    ["e", 0],
    ["s", 5],
    ["s-plus", 6],
  ] as const) {
    test(`journey rank ${rank.toUpperCase()}`, async ({ page }) => {
      await page.goto("/");
      await page.evaluate(() => document.fonts.ready);
      const show = page.locator("[data-show]");
      await show.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
      await expect(show).toHaveAttribute("data-live", "");
      await page.locator("[data-show-pick]").nth(index).click();
      await expect(show).toHaveAttribute("data-active", String(index));
      const slide = page.locator("[data-slide]").nth(index);
      await expect
        .poll(() =>
          slide
            .locator("img")
            .evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0),
        )
        .toBe(true);
      // The row has stopped moving once the card is centred.
      await expect
        .poll(() =>
          slide.evaluate((el) => {
            const box = el.getBoundingClientRect();
            return Math.abs(box.left + box.width / 2 - document.documentElement.clientWidth / 2);
          }),
        )
        .toBeLessThan(1);
      await page.mouse.move(0, 0);
      await expect(show).toHaveScreenshot(`journey-rank-${rank}.png`, {
        animations: "disabled",
        mask: [slide.locator(".card__stats")], // tenure and XP move with the calendar
        maxDiffPixelRatio: 0.01,
        threshold: 0.02,
      });
    });
  }
});

// The journey slideshow (docs/superpowers/specs/2026-12-22-journey-slideshow-design.md): one click
// moves one rank and always lands, and the page's vertical scroll is never held.
import { expect, test, type Page } from "@playwright/test";
import { career } from "../src/data/career";

const RANKS = career.map((s) => s.rankLabel);
const LAST = RANKS.length - 1;

const show = (page: Page) => page.locator("[data-show]");
const next = (page: Page) => page.getByRole("button", { name: "Next rank" });
const prev = (page: Page) => page.getByRole("button", { name: "Previous rank" });
const chip = (page: Page, i: number) => page.locator("[data-show-pick]").nth(i);

/** The index of the card whose centre sits on the row's centre, or -1 while it is moving. */
const centred = (page: Page) =>
  page.evaluate(() => {
    const row = document.querySelector("[data-show-track]")!.getBoundingClientRect();
    const middle = row.left + row.width / 2;
    return [...document.querySelectorAll("[data-slide]")].findIndex((slide) => {
      const box = slide.getBoundingClientRect();
      return Math.abs(box.left + box.width / 2 - middle) < 3;
    });
  });

/** The active card, the lit chip and the card on screen all agree. */
async function expectRank(page: Page, i: number) {
  await expect(show(page)).toHaveAttribute("data-active", String(i));
  await expect.poll(() => centred(page)).toBe(i);
  await expect(show(page)).toHaveAttribute("data-active", String(i));
  await expect(page.locator("[data-show-pick][aria-current]")).toHaveCount(1);
  await expect(chip(page, i)).toHaveAttribute("aria-current", "true");
}

async function open(page: Page) {
  await page.goto("/");
  await expect(show(page)).toHaveAttribute("data-ready", "");
  await page
    .locator("[data-show-track]")
    .evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
}

test.describe("the slideshow", () => {
  test("the next arrow walks all seven ranks, one per click, and stops at S+", async ({ page }) => {
    await open(page);
    await expectRank(page, 0);
    await expect(prev(page)).toHaveAttribute("aria-disabled", "true");
    for (let i = 1; i <= LAST; i++) {
      await next(page).click();
      await expectRank(page, i);
    }
    await expect(next(page)).toHaveAttribute("aria-disabled", "true");
    await next(page).click({ force: true });
    await expectRank(page, LAST);
  });

  test("quick clicks count every click", async ({ page }) => {
    await open(page);
    for (let i = 0; i < 4; i++) await next(page).click();
    await expectRank(page, 4);
    for (let i = 0; i < 3; i++) await prev(page).click();
    await expectRank(page, 1);
  });

  test("a chip jumps straight to its rank, and the change is announced", async ({ page }) => {
    await open(page);
    await chip(page, LAST).click();
    await expectRank(page, LAST);
    await expect(page.locator("[data-show-live]")).toHaveText("Rank S+, Sr. Systems Architect");
    await chip(page, 0).click();
    await expectRank(page, 0);
  });

  test("the arrow keys move from wherever focus is, right after a click too", async ({ page }) => {
    await open(page);
    await chip(page, 2).click();
    await expectRank(page, 2);
    await page.keyboard.press("ArrowRight");
    await expectRank(page, 3);
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("ArrowLeft");
    await expectRank(page, 1);
  });

  test("a sideways scroll, as from a swipe, picks the card it lands on", async ({ page }) => {
    await open(page);
    await page.locator("[data-show-track]").evaluate((el) => {
      const [a, b] = [...el.querySelectorAll<HTMLElement>("[data-slide]")];
      el.scrollBy({ left: b!.offsetLeft - a!.offsetLeft });
    });
    await expectRank(page, 1);
    await next(page).click();
    await expectRank(page, 2);
  });

  test("keeps its rank through a resize", async ({ page }, info) => {
    test.skip(info.project.name !== "desktop", "desktop windows");
    await open(page);
    await chip(page, 3).click();
    await expectRank(page, 3);
    await page.setViewportSize({ width: 800, height: 900 });
    await expectRank(page, 3);
    await page.setViewportSize({ width: 1440, height: 900 });
    await expectRank(page, 3);
  });

  test("never holds the page: a wheel over the card scrolls straight past", async ({
    page,
  }, info) => {
    test.skip(info.project.name !== "desktop", "mouse wheel");
    await open(page);
    const box = (await page.locator("[data-show-track]").boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    const before = await page.evaluate(() => scrollY);
    await page.mouse.wheel(0, 600);
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(before + 550);
    await expect(show(page)).toHaveAttribute("data-active", "0");
  });

  test("real touches: sideways changes the rank, vertical scrolls the page", async ({
    page,
  }, info) => {
    test.skip(info.project.name !== "pixel-7", "CDP touch drags work only on Chromium");
    await open(page);
    const cdp = await page.context().newCDPSession(page);
    const box = (await page.locator("[data-show-track]").boundingBox())!;
    const swipe = (xDistance: number, yDistance: number) =>
      cdp.send("Input.synthesizeScrollGesture", {
        x: box.x + box.width / 2,
        y: box.y + Math.min(box.height, 400) / 2,
        xDistance,
        yDistance,
        speed: 1500,
      });
    const before = await page.evaluate(() => scrollY);
    await swipe(-260, 0);
    await expectRank(page, 1);
    expect(await page.evaluate(() => scrollY)).toBe(before);
    await swipe(0, -200);
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(before + 100);
    await expect(show(page)).toHaveAttribute("data-active", "1");
  });

  test("the page never scrolls sideways, and the arrows sit on the visible portrait", async ({
    page,
  }) => {
    await open(page);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    const art = (await page.locator(".slide.is-active .card__window").boundingBox())!;
    for (const arrow of [prev(page), next(page)]) {
      const box = (await arrow.boundingBox())!;
      expect(box.y).toBeGreaterThan(art.y);
      expect(box.y + box.height).toBeLessThan(art.y + art.height);
      expect(box.width).toBeGreaterThanOrEqual(44);
    }
  });

  test("fits a 320 px screen", async ({ page }, info) => {
    test.skip(info.project.name !== "desktop", "one project is enough");
    await page.setViewportSize({ width: 320, height: 640 });
    await open(page);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  });

  test("shows every line of the active card", async ({ page }) => {
    await open(page);
    await chip(page, LAST).click();
    await expectRank(page, LAST);
    const card = page.locator(".slide.is-active");
    await expect(card.getByRole("heading")).toHaveText("Sr. Systems Architect");
    for (const line of await card.locator(".line:not(.card__log)").all()) {
      await expect(line).toHaveCSS("opacity", "1");
    }
    await expect
      .poll(() =>
        card.locator("img").evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0),
      )
      .toBe(true);
  });
});

test("reduced motion: ranks change at once and nothing animates", async ({ page }, info) => {
  test.skip(info.project.name !== "reduced-motion", "reduced-motion project only");
  await open(page);
  await next(page).click();
  expect(await centred(page)).toBe(1);
  await chip(page, LAST).click();
  await expect(page.locator(".slide.is-active .energy path").first()).toHaveCSS(
    "animation-name",
    "none",
  );
  await expect(page.locator(".slide .card").first()).toHaveCSS("opacity", "1");
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("the row still scrolls, every line shows and the controls are gone", async ({
    page,
  }, info) => {
    test.skip(info.project.name !== "desktop", "one project is enough");
    await page.goto("/");
    await expect(page.locator(".show__controls")).toBeHidden();
    await expect(page.locator("[data-slide]")).toHaveCount(RANKS.length);
    await expect(page.locator("[data-slide] .card__title").first()).toHaveCSS("opacity", "1");
    await expect(page.locator("[data-show-track]")).toHaveCSS("overflow-x", "auto");
  });
});

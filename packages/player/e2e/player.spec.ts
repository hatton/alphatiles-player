import { expect, test, type Page } from "@playwright/test";

type Event = { source: string; type: string; [k: string]: unknown };

async function open(page: Page, query: string) {
  await page.addInitScript(() => {
    (window as unknown as { events: unknown[] }).events = [];
    window.addEventListener("message", (e) => {
      if (e.data?.source === "alphatiles-player") (window as unknown as { events: unknown[] }).events.push(e.data);
    });
  });
  await page.goto(`/?${query}`);
}

const events = (page: Page) => page.evaluate(() => (window as unknown as { events: Event[] }).events);

test("Peru in English: shows a picture and four spellings, and scores the right one", async ({ page }, info) => {
  await open(page, "bundle=/bundles/engEnglish4.alphatiles&country=Peru&gameNumber=64&color=3");
  const image = page.getByTestId("word-image").locator("img");
  await expect(image).toBeVisible({ timeout: 30_000 });
  await expect.poll(() => image.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
  expect(await image.getAttribute("src")).toMatch(/^blob:/);

  const choices = page.getByTestId("choice");
  await expect(choices).toHaveCount(4);
  const texts = await choices.allTextContents();
  expect(new Set(texts).size).toBe(4);
  await page.screenshot({ path: info.outputPath("peru-eng.png") });

  await page.locator('[data-testid=choice][data-correct=false]').first().click();
  await expect.poll(async () => (await events(page)).some((e) => e.type === "answer" && e.correct === false)).toBe(true);
  await expect(page.getByTestId("points")).toHaveText("0");

  await expect(page.locator('[data-testid=choice][data-correct=true]')).toBeEnabled();
  await page.locator('[data-testid=choice][data-correct=true]').click();
  await expect(page.getByTestId("points")).toHaveText("2");
  await expect(page.locator('[data-testid=trackers] img[data-complete=true]')).toHaveCount(1);
  await page.screenshot({ path: info.outputPath("peru-eng-won.png") });

  const advance = page.getByTestId("advance");
  await expect(advance).toBeEnabled({ timeout: 15_000 });
  await advance.click();
  await expect(page.locator('[data-testid=choice]:enabled')).toHaveCount(4);
  await expect(page.getByTestId("points")).toHaveText("2");

  const types = (await events(page)).map((e) => e.type);
  expect(types).toEqual(expect.arrayContaining(["ready", "gameStarted", "answer", "progress"]));
  expect((await events(page)).find((e) => e.type === "progress" && e.pointsDelta === 2)).toMatchObject({ points: 2, trackerCount: 1 });
});

test("Peru in Me'phaa uses the pack's font", async ({ page }, info) => {
  await open(page, "bundle=/bundles/tpxTeocuitlapa.alphatiles&country=Peru&gameNumber=80&challengeLevel=3&color=3");
  await expect(page.getByTestId("choice")).toHaveCount(4, { timeout: 30_000 });
  await expect.poll(() => page.evaluate(() => document.fonts.check('16px "AlphaTilesPack"'))).toBe(true);
  const family = await page.getByTestId("choice").first().evaluate((el) => getComputedStyle(el).fontFamily);
  expect(family).toContain("AlphaTilesPack");
  await page.screenshot({ path: info.outputPath("peru-tpx.png") });
});

test("a country with no port says so and still exits", async ({ page }) => {
  await open(page, "bundle=/bundles/engEnglish4.alphatiles&country=Romania&gameNumber=1");
  await expect(page.getByTestId("not-available")).toBeVisible({ timeout: 30_000 });
  await page.getByTestId("home").click();
  await expect.poll(async () => (await events(page)).map((e) => e.type)).toContain("exit");
});

test("startGame message starts a game after the bundle loads", async ({ page }) => {
  await open(page, "bundle=/bundles/engEnglish4.alphatiles");
  await expect.poll(async () => (await events(page)).map((e) => e.type), { timeout: 30_000 }).toContain("ready");
  await page.evaluate(() =>
    window.postMessage({ target: "alphatiles-player", type: "startGame", country: "Peru", challengeLevel: 2, gameNumber: 71, color: 3 }, "*"),
  );
  await expect(page.getByTestId("choice")).toHaveCount(4);
  await expect(page.getByTestId("challenge-level")).toHaveText("2");
});

test("a missing bundle posts an error", async ({ page }) => {
  await open(page, "bundle=/bundles/nope.alphatiles&country=Peru");
  await expect(page.getByTestId("error")).toBeVisible();
  await expect.poll(async () => (await events(page)).map((e) => e.type)).toContain("error");
});

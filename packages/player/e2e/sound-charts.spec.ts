import { expect, test } from "@playwright/test";
import { ENGLISH, MEPHAA, events, open } from "./helpers";

test("Malaysia: pages through the words, and has no score or advance arrow", async ({ page }, info) => {
  await open(page, `${ENGLISH}&country=Malaysia&gameNumber=2&color=5`);
  const words = page.getByTestId("word");
  await expect(words).toHaveCount(11, { timeout: 30_000 });
  await expect(page.getByTestId("points")).toHaveCount(0);
  await expect(page.getByTestId("advance")).toHaveCount(0);
  await expect(page.getByTestId("page-back")).toBeHidden();

  const firstPage = await words.allTextContents();
  await words.first().click();
  await page.getByTestId("page-forward").click();
  expect(await words.allTextContents()).not.toEqual(firstPage);
  await page.getByTestId("page-back").click();
  expect(await words.allTextContents()).toEqual(firstPage);
  await page.screenshot({ path: info.outputPath("malaysia.png") });

  await page.getByTestId("home").click();
  await expect.poll(async () => (await events(page)).map((e) => e.type)).toContain("exit");
});

for (const [mode, count] of [["T", 45], ["S", 35]] as const) {
  test(`Sudan ${mode}: shows the pieces and takes presses again after each sound`, async ({ page }, info) => {
    await open(page, `${MEPHAA}&country=Sudan&gameNumber=10&color=5&syllableGame=${mode}`);
    const pieces = page.getByTestId("piece");
    await expect(pieces).toHaveCount(count, { timeout: 30_000 });
    await pieces.first().click();
    await expect(pieces.nth(1)).toBeEnabled({ timeout: 15_000 });
    await pieces.nth(1).click();
    await page.screenshot({ path: info.outputPath(`sudan-${mode}.png`) });
    await expect(page.getByTestId("page-forward")).toBeVisible({ visible: mode === "S" });
  });
}

for (const level of [1, 2]) {
  test(`Iraq level ${level}: a pressed tile turns into a word and back`, async ({ page }, info) => {
    await open(page, `${MEPHAA}&country=Iraq&gameNumber=3&color=5&challengeLevel=${level}`);
    const tile = page.getByTestId("tile").first();
    await expect(tile).toHaveText("a", { timeout: 30_000 });
    await tile.click();
    await expect(tile).toHaveAttribute("data-word", level === 2 ? "fuego" : /.+/, { timeout: 15_000 });
    await expect(tile.locator("img")).toBeVisible();
    await page.screenshot({ path: info.outputPath(`iraq-${level}.png`) });
    await expect(tile).toHaveText("a", { timeout: 15_000 });
    await expect(page.getByTestId("tile").nth(1)).toBeEnabled({ timeout: 15_000 });
  });
}

test("Romania: walks through the tiles and through the words of a tile", async ({ page }, info) => {
  await open(page, `${MEPHAA}&country=Romania&gameNumber=1&color=5`);
  const tile = page.getByTestId("tile");
  await expect(tile).toHaveText("a", { timeout: 30_000 });
  const count = page.getByTestId("word-count");
  await expect(count).toHaveText("1 / 8");
  const word = page.getByTestId("word-text");
  const first = await word.textContent();

  await page.getByTestId("next-word").click();
  await expect(count).toHaveText("2 / 8");
  expect(await word.textContent()).not.toBe(first);
  await page.getByTestId("previous-word").click();
  await page.getByTestId("previous-word").click();
  await expect(count).toHaveText("8 / 8");

  await page.getByTestId("next-tile").click({ timeout: 15_000 });
  await expect(tile).not.toHaveText("a");
  await expect(count).toHaveText(/^1 \//);
  await page.screenshot({ path: info.outputPath("romania.png") });
  await page.getByTestId("previous-tile").click({ timeout: 15_000 });
  await expect(tile).toHaveText("a");
});

import { expect, test, type Page } from "@playwright/test";
import { MEPHAA, advance, correctAnswers, open } from "./helpers";

const start = `${MEPHAA}&country=Chile&gameNumber=115&color=6`;

async function guess(page: Page, tiles: string[]) {
  for (const t of tiles) await page.getByTestId("key").filter({ hasText: new RegExp(`^${t}$`) }).click();
  await page.getByTestId("check").click();
}

test("Chile: a lost round shows the word, gives no points and still leads on", async ({ page }, info) => {
  await open(page, start);
  const rows = page.getByTestId("guess");
  await expect(rows).toHaveCount(6, { timeout: 30_000 });
  const x = ["x", "x", "x", "x", "x"];

  await page.getByTestId("key").first().click();
  await expect(page.getByTestId("check")).toBeDisabled();
  await page.getByTestId("delete").click();
  await expect(rows.first()).toHaveText("");

  for (let i = 0; i < 6; i++) await guess(page, x);
  await expect(page.getByTestId("answer")).toBeVisible();
  await expect.poll(() => correctAnswers(page, false)).toBe(1);
  await expect(page.getByTestId("points")).toHaveText("0");
  await page.screenshot({ path: info.outputPath("lost.png") });
  await advance(page);
  await expect(page.getByTestId("answer")).toHaveCount(0);
  await expect(rows.first()).toHaveText("");
});

test("Chile: finding the word wins a point", async ({ page }, info) => {
  // With this random source each round has the same secret, so a lost round tells the next one's word.
  await page.addInitScript(() => (Math.random = () => 0.5));
  await open(page, start);
  await expect(page.getByTestId("guess")).toHaveCount(6, { timeout: 30_000 });
  for (let i = 0; i < 6; i++) await guess(page, ["x", "x", "x", "x", "x"]);
  const secret = await page.getByTestId("answer").getByTestId("cell").allTextContents();

  await page.reload();
  await expect(page.getByTestId("guess")).toHaveCount(6, { timeout: 30_000 });
  await guess(page, [...secret].reverse());
  await guess(page, secret);
  await expect(page.locator('[data-testid=guess]:nth-child(2) [data-mark="right"]')).toHaveCount(5);
  await expect(page.getByTestId("points")).toHaveText("1");
  await page.screenshot({ path: info.outputPath("won.png") });
  await advance(page);
});

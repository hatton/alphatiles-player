import { expect, test } from "@playwright/test";
import { ENGLISH, MEPHAA, advance, correctAnswers, open } from "./helpers";

for (const { name, query, count } of [
  { name: "tiles, level 1", query: `${ENGLISH}&country=Georgia&gameNumber=58&color=4`, count: 6 },
  { name: "syllables, level 6", query: `${MEPHAA}&country=Georgia&gameNumber=97&color=11&challengeLevel=6&syllableGame=S`, count: 18 },
]) {
  test(`Georgia, ${name}: plays a round`, async ({ page }, info) => {
    await open(page, query);
    const choices = page.getByTestId("choice");
    await expect(choices).toHaveCount(count, { timeout: 30_000 });
    await expect(page.getByTestId("word-text")).toHaveText("");

    await page.locator("[data-testid=choice][data-correct=false]").first().click({ timeout: 15_000 });
    await expect.poll(() => correctAnswers(page, false)).toBe(1);
    await expect(page.getByTestId("points")).toHaveText("0");

    await page.locator("[data-testid=choice][data-correct=true]").click({ timeout: 15_000 });
    await expect(page.getByTestId("points")).toHaveText("1");
    await expect(page.getByTestId("word-text")).not.toHaveText("");
    await page.screenshot({ path: info.outputPath("won.png") });

    await advance(page);
    await expect(page.getByTestId("word-text")).toHaveText("");
    await expect(page.getByTestId("points")).toHaveText("1");
  });
}

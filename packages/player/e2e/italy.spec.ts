import { expect, test } from "@playwright/test";
import { ENGLISH, MEPHAA, advance, correctAnswers, open } from "./helpers";

for (const { name, query } of [
  { name: "pictures", query: `${ENGLISH}&country=Italy&gameNumber=66&color=1` },
  { name: "words only", query: `${MEPHAA}&country=Italy&gameNumber=82&color=1&challengeLevel=2` },
]) {
  test(`Italy, ${name}: beans on the called words make a lotería`, async ({ page }, info) => {
    test.setTimeout(240_000);
    await open(page, query);
    const cards = page.getByTestId("card");
    await expect(cards).toHaveCount(16, { timeout: 30_000 });
    const caller = page.getByTestId("hear-word");
    const nextWord = page.getByTestId("next-word");
    await expect(page.locator("[data-testid=card] img:not([src*=bean])")).toHaveCount(name === "pictures" ? 16 : 0);

    const called = await caller.getAttribute("data-word");
    await page.locator(`[data-testid=card]:not([data-word="${called}"])`).first().click({ timeout: 15_000 });
    await expect.poll(() => correctAnswers(page, false)).toBe(1);

    // Every word of the board is in the deck, so a line fills before the deck runs out.
    for (let i = 0; i < 60 && (await page.locator("[data-loteria=true]").count()) === 0; i++) {
      await expect(caller).toBeEnabled({ timeout: 20_000 });
      const card = page.locator(`[data-testid=card][data-word="${await caller.getAttribute("data-word")}"]`);
      await ((await card.count()) ? card : nextWord).click({ timeout: 15_000 });
    }
    await expect(page.locator("[data-loteria=true]")).toHaveCount(4);
    await expect(page.getByTestId("points")).toHaveText("4");
    await page.screenshot({ path: info.outputPath("won.png") });
    await advance(page);
    await expect(page.locator("[data-bean=true]")).toHaveCount(0);
  });
}

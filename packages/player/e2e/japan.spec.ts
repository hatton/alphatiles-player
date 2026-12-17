import { expect, test } from "@playwright/test";
import { MEPHAA, advance, open } from "./helpers";

for (const level of [1, 2]) {
  test(`Japan level ${level}: joining the tiles of each syllable wins`, async ({ page }, info) => {
    await open(page, `${MEPHAA}&country=Japan&gameNumber=106&color=12&syllableGame=S&challengeLevel=${level}`);
    const links = page.getByTestId("link");
    await expect(links.first()).toBeVisible({ timeout: 30_000 });
    const toJoin = page.locator("[data-testid=link][data-break=false]");
    const count = await toJoin.count();

    // Join two syllables by mistake, where the word has a break, and take that back.
    const wrong = page.locator("[data-testid=link][data-break=true]");
    if (await wrong.count()) {
      const total = await links.count();
      const index = Number(await wrong.first().getAttribute("data-index"));
      await wrong.first().click();
      await expect(links).toHaveCount(total - 1);
      await page.getByTestId("tile").nth(index + 1).click();
      await expect(links).toHaveCount(total);
    }
    for (let i = 0; i < count; i++) {
      await expect(page.getByTestId("points")).toHaveText("0");
      await toJoin.first().click();
    }
    await expect(page.getByTestId("points")).toHaveText("1");
    await page.screenshot({ path: info.outputPath("won.png") });
    await advance(page);
    await expect(links.first()).toBeVisible();
  });
}

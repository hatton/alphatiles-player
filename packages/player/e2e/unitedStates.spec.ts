import { expect, test } from "@playwright/test";
import { ENGLISH, MEPHAA, advance, open } from "./helpers";

for (const { name, query } of [
  { name: "tiles, level 1", query: `${ENGLISH}&country=UnitedStates&gameNumber=79&color=10` },
  { name: "tiles, level 3", query: `${MEPHAA}&country=UnitedStates&gameNumber=111&color=10&challengeLevel=3` },
  { name: "syllables, level 1", query: `${MEPHAA}&country=UnitedStates&gameNumber=104&color=10&syllableGame=S` },
]) {
  test(`UnitedStates, ${name}: builds the word one choice at a time`, async ({ page }, info) => {
    await open(page, query);
    const built = page.getByTestId("built-word");
    await expect(built).toHaveText(/^(__)+$/, { timeout: 30_000 });
    const right = page.locator("[data-testid=choice][data-correct=true]");
    const count = await right.count();

    await page.locator("[data-testid=choice][data-correct=false]").first().click();
    for (let i = 1; i < count; i++) await right.nth(i).click();
    await expect(built).not.toHaveText(/__/);
    await expect(page.getByTestId("points")).toHaveText("0");
    await expect(page.getByTestId("advance")).toBeDisabled();

    await right.first().click();
    await expect(built).toHaveText((await right.allTextContents()).join(""));
    await expect(page.getByTestId("points")).toHaveText("2");
    await page.screenshot({ path: info.outputPath("won.png") });
    await advance(page);
    await expect(built).toHaveText(/^(__)+$/);
  });
}

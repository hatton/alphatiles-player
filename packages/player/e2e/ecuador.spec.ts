import { expect, test } from "@playwright/test";
import { ENGLISH, advance, correctAnswers, open } from "./helpers";

test("Ecuador: the player finds the target word among eight boxes", async ({ page }, info) => {
  await open(page, `${ENGLISH}&country=Ecuador&gameNumber=65&color=0`);
  const choices = page.getByTestId("choice");
  await expect(choices).toHaveCount(8, { timeout: 30_000 });
  const target = await page.getByTestId("target-word").textContent();

  await page.locator("[data-testid=choice][data-correct=false]").first().click();
  await expect.poll(() => correctAnswers(page, false)).toBe(1);

  await choices.filter({ hasText: new RegExp(`^${target}$`) }).click({ timeout: 15_000 });
  await expect(page.getByTestId("points")).toHaveText("2");
  await page.screenshot({ path: info.outputPath("won.png") });
  await advance(page);
  await expect(page.locator("[data-testid=choice]:enabled")).toHaveCount(8);
});

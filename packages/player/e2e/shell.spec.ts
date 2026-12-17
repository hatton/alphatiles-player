import { expect, test, type Page } from "@playwright/test";
import { ENGLISH, correctAnswers, events, open } from "./helpers";

const PERU = `${ENGLISH}&country=Peru&gameNumber=64&color=3`;
const choice = (page: Page, correct: boolean) => page.locator(`[data-testid=choice][data-correct=${correct}]`).first();
const typesOf = async (page: Page) => (await events(page)).map((e) => e.type);

test("a wrong answer locks nothing: the right one can follow at once", async ({ page }) => {
  await open(page, PERU);
  await expect(choice(page, false)).toBeEnabled({ timeout: 30_000 });
  // The state right after the press, while the incorrect sound still plays.
  const enabled = await choice(page, false).evaluate(async (button: HTMLButtonElement) => {
    button.click();
    await new Promise((resolve) => setTimeout(resolve, 30));
    return document.querySelectorAll("[data-testid=choice]:enabled").length;
  });
  expect(enabled).toBe(4);
  await choice(page, true).click();
  await expect.poll(() => correctAnswers(page, true)).toBe(1);
});

test("the twelfth tracker locks the game, brings the celebration and then asks for the next game", async ({ page }) => {
  await open(page, `${PERU}&trackerCount=11&points=22`);
  await expect(choice(page, true)).toBeEnabled({ timeout: 30_000 });
  await choice(page, true).click();
  await expect(page.locator("[data-testid=trackers] img[data-complete=true]")).toHaveCount(12);
  await expect(page.getByTestId("advance")).toBeDisabled();
  await expect(page.getByTestId("celebration")).toBeVisible({ timeout: 5000 });
  expect(await typesOf(page)).not.toContain("nextGame");
  await expect.poll(async () => (await events(page)).find((e) => e.type === "nextGame"), { timeout: 5000 }).toMatchObject({ gameNumber: 64 });
});

test("the home button of the celebration returns to the menu, and no next game follows", async ({ page }) => {
  await open(page, `${PERU}&trackerCount=11`);
  await expect(choice(page, true)).toBeEnabled({ timeout: 30_000 });
  await choice(page, true).click();
  await page.getByTestId("celebration-home").click({ timeout: 5000 });
  await expect.poll(() => typesOf(page)).toContain("exit");
  await page.waitForTimeout(2500);
  expect(await typesOf(page)).not.toContain("nextGame");
});

test("a press still shows after it has disabled its button", async ({ page }) => {
  await open(page, PERU);
  const right = choice(page, true);
  await expect(right).toBeEnabled({ timeout: 30_000 });
  const seen = await right.evaluate(async (button: HTMLButtonElement) => {
    button.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, pointerId: 1 }));
    button.dispatchEvent(new PointerEvent("pointerup", { bubbles: true, pointerId: 1 }));
    button.click();
    await new Promise((resolve) => setTimeout(resolve, 30));
    const during = { disabled: button.disabled, pressed: "pressed" in button.dataset };
    await new Promise((resolve) => setTimeout(resolve, 300));
    return { during, after: "pressed" in button.dataset };
  });
  expect(seen).toEqual({ during: { disabled: true, pressed: true }, after: false });
});

test("a press on a button that is disabled shows nothing", async ({ page }) => {
  await open(page, `${ENGLISH}&country=China&gameNumber=90`);
  const still = page.locator("[data-testid=tile][data-slideable=false]:disabled").first();
  await expect(still).toBeVisible({ timeout: 30_000 });
  await still.dispatchEvent("pointerdown", { pointerId: 1 });
  expect(await still.getAttribute("data-pressed")).toBeNull();
});

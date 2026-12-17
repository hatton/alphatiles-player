import { expect, test } from "@playwright/test";
import { ENGLISH, advance, open } from "./helpers";

test("Mexico: finding every pair wins, and the two cards of a pair share one color", async ({ page }) => {
  test.setTimeout(120_000);
  await open(page, `${ENGLISH}&country=Mexico&gameNumber=69&color=0`);
  const cards = page.getByTestId("card");
  await expect(cards).toHaveCount(6, { timeout: 30_000 });

  // Turn up every card once to learn where the words are, then take the pairs that are left.
  const places = new Map<string, number[]>();
  const turnUp = async (a: number, b: number) => {
    await cards.nth(a).click({ timeout: 20_000 });
    await cards.nth(b).click({ timeout: 20_000 });
  };
  for (let i = 0; i < 6; i += 2) {
    await turnUp(i, i + 1);
    for (const j of [i, i + 1]) {
      const word = (await cards.nth(j).getAttribute("data-word"))!;
      places.set(word, [...(places.get(word) ?? []), j]);
    }
    await expect(page.locator("[data-testid=card][data-state=SELECTED]")).toHaveCount(0, { timeout: 20_000 });
  }
  for (const [a, b] of places.values()) {
    if ((await cards.nth(a).getAttribute("data-state")) !== "PAIRED") await turnUp(a, b);
    await expect(cards.nth(b)).toHaveAttribute("data-state", "PAIRED", { timeout: 20_000 });
  }
  await expect(page.getByTestId("points")).toHaveText("3");
  const colorOf = (i: number) => cards.nth(i).evaluate((card) => getComputedStyle(card).color);
  const colors = [];
  for (const [a, b] of places.values()) {
    expect(await colorOf(a)).toBe(await colorOf(b));
    colors.push(await colorOf(a));
  }
  expect(new Set(colors).size).toBeGreaterThan(1);
  await advance(page);
});

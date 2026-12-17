import { expect, test, type Page } from "@playwright/test";
import { strToU8, strFromU8, unzipSync, zipSync } from "fflate";
import { readFileSync } from "node:fs";
import { ENGLISH, advance, open } from "./helpers";

const SIZE = 7;

/** The cells that spell `word` in a straight line on the board. */
function findOnBoard(texts: string[], word: string): number[] | undefined {
  for (let cell = 0; cell < SIZE * SIZE; cell++) {
    for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [-1, 1], [-1, 0], [0, -1], [-1, -1], [1, -1]]) {
      const cells: number[] = [];
      let x = cell % SIZE;
      let y = Math.floor(cell / SIZE);
      let text = "";
      while (x >= 0 && y >= 0 && x < SIZE && y < SIZE && text.length < word.length) {
        cells.push(y * SIZE + x);
        text += texts[y * SIZE + x];
        x += dx;
        y += dy;
      }
      if (text === word && cells.length > 1) return cells;
    }
  }
  return undefined;
}

/** `cellsToPress` picks, from the cells that spell a word, those that the player presses. */
async function playRound(page: Page, cellsToPress = (cells: number[]) => cells) {
  const tiles = page.getByTestId("tile");
  await expect(tiles).toHaveCount(SIZE * SIZE, { timeout: 30_000 });
  const pictures = page.locator("[data-testid=word-image]:visible");
  const goal = await pictures.count();
  const texts = await tiles.allTextContents();
  for (let left = goal; left > 0; left--) {
    await pictures.first().click({ timeout: 20_000 });
    const word = await page.getByTestId("shown-word").textContent();
    const cells = findOnBoard(texts, word!)!;
    expect(cells, word!).toBeDefined();
    for (const c of cellsToPress(cells)) await tiles.nth(c).click({ timeout: 20_000 });
    await expect(pictures).toHaveCount(left - 1, { timeout: 20_000 });
  }
  return goal;
}

for (const level of [1, 2, 3]) {
  test(`Myanmar level ${level}: finding every pictured word wins a point for each`, async ({ page }, info) => {
    test.setTimeout(180_000);
    await open(page, `${ENGLISH}&country=Myanmar&gameNumber=81&color=8&challengeLevel=${level}`);
    const goal = await playRound(page);
    await expect(page.getByTestId("points")).toHaveText(String(goal));
    await page.screenshot({ path: info.outputPath("won.png") });
    await advance(page);
    await expect(page.locator("[data-testid=tile][data-found=true]")).toHaveCount(0);
  });
}

test("Myanmar with selection method 1: pressing a word's last and first tile finds it", async ({ page }) => {
  test.setTimeout(180_000);
  const files = unzipSync(readFileSync(new URL("../../../bundles/engEnglish4.alphatiles", import.meta.url)));
  const pack = JSON.parse(strFromU8(files["pack.json"]));
  pack.tables.settings.push(["99. Selection Method for Word Search (Myanmar)", "1"]);
  const bundle = Buffer.from(zipSync({ ...files, "pack.json": strToU8(JSON.stringify(pack)) }, { level: 0 }));
  await page.route("**/bundles/method1.alphatiles", (route) => route.fulfill({ body: bundle, contentType: "application/zip" }));

  await open(page, "bundle=/bundles/method1.alphatiles&country=Myanmar&gameNumber=81&color=8&challengeLevel=2");
  const goal = await playRound(page, (cells) => [cells.at(-1)!, cells[0]]);
  await expect(page.getByTestId("points")).toHaveText(String(goal));
});

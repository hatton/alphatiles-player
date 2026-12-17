import { describe, expect, it } from "vitest";
import { stageLists } from "../../model";
import { loadLanguage } from "../../test/languageAssets";
import { BOX_COUNT, MAX_BOTTOM, MIN_Y, makeEcuadorRound, placeBoxes } from "./ecuadorLogic";

const tpx = loadLanguage("tpxTeocuitlapa");
const words = stageLists(tpx, 1).cumulativeStageBasedWordList;

describe("placeBoxes", () => {
  it.each([0.4, 0.58, 0.625])("on a screen of aspect %f keeps every box in its area and clear of the others", (aspect) => {
    for (let n = 0; n < 100; n++) {
      const boxes = placeBoxes(aspect);
      expect(boxes).toHaveLength(BOX_COUNT);
      boxes.forEach((a, i) => {
        expect(a.x).toBeGreaterThanOrEqual(0);
        expect(a.y).toBeGreaterThanOrEqual(MIN_Y);
        expect(a.x + a.width).toBeLessThanOrEqual(1);
        expect(a.y + a.height).toBeLessThanOrEqual(MAX_BOTTOM);
        for (const b of boxes.slice(i + 1)) {
          const overlap = a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
          expect(overlap).toBe(false);
        }
      });
    }
  });

  it("still gives eight boxes when the random source can place only one", () => {
    expect(placeBoxes(0.58, () => 0.1)).toHaveLength(BOX_COUNT);
  });
});

describe("makeEcuadorRound", () => {
  it("offers the word once, among seven other words", () => {
    for (let n = 0; n < 50; n++) {
      const r = makeEcuadorRound(words, 0.58)!;
      expect(r.choices).toHaveLength(BOX_COUNT);
      expect(r.choices.filter((c) => c === r.correct)).toHaveLength(1);
      expect(r.correct).not.toMatch(/[.#]/);
    }
  });

  it("needs nine words", () => {
    expect(makeEcuadorRound(words.slice(0, 8), 0.58)).toBeUndefined();
    expect(makeEcuadorRound(words.slice(0, 9), 0.58)).toBeDefined();
  });
});

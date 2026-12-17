import { describe, expect, it } from "vitest";
import { parseWordIntoTiles, stageLists, type LanguageModel } from "../../model";
import { loadLanguage, sequence } from "../../test/languageAssets";
import { TILES_PER_PAGE, chartPages, wordForTile } from "./iraqLogic";

const eng = loadLanguage("engEnglish4");
const tpx = loadLanguage("tpxTeocuitlapa");
const chart = (lang: LanguageModel) => chartPages(lang, stageLists(lang, 1).cumulativeStageBasedTileList);

describe("chartPages", () => {
  it("sorts the tiles by text, 35 to a page", () => {
    const pages = chart(tpx);
    const texts = pages.flat().map((t) => t.text);
    expect(texts).toEqual([...texts].sort());
    expect(texts).toHaveLength(tpx.tiles.length);
    expect(pages[0]).toHaveLength(TILES_PER_PAGE);
  });

  it("shows a multitype tile once per type only when the language differentiates the types", () => {
    const multi = tpx.MULTITYPE_TILES[0];
    const count = (lang: LanguageModel) => chart(lang).flat().filter((t) => t.text === multi).length;
    expect(count(tpx)).toBe(2);
    expect(count({ ...tpx, differentiatesTileTypes: false })).toBe(1);
  });
});

describe("wordForTile", () => {
  const tile = tpx.tileMap.get("a")!;

  it("at level 1 picks a random word that starts with the tile", () => {
    const starts = new Set<string>();
    for (const r of [0, 0.3, 0.6, 0.99]) {
      const word = wordForTile(tpx, tile, 1, sequence(r))!;
      expect(parseWordIntoTiles(tpx, word.wordInLOP, word)[0].text).toBe("a");
      starts.add(word.wordInLOP);
    }
    expect(starts.size).toBeGreaterThan(1);
  });

  it("at level 2 shows the tile's iconic word", () => {
    expect(wordForTile(tpx, tile, 2)!.wordInLOP).toBe(tile.iconicWord);
  });

  it("at level 2 falls back to a random word when the tile has no iconic word", () => {
    const sh = { ...eng.tileMap.get("sh")!, iconicWord: "-" };
    expect(wordForTile(eng, sh, 2, sequence(0))!.wordInLOP.startsWith("sh")).toBe(true);
  });

  it("finds no word for a tile that starts none, under scan setting 1", () => {
    const unused = { ...eng.tiles[0], text: "zzz" };
    expect(wordForTile(eng, unused, 1)).toBeUndefined();
  });
});

import { describe, expect, it } from "vitest";
import { stageLists } from "../../model";
import { loadLanguage } from "../../test/languageAssets";
import { SYLLABLES_PER_PAGE, TILES_PER_PAGE, syllablePages, tilePages } from "./sudanPages";

const eng = loadLanguage("engEnglish4");
const tpx = loadLanguage("tpxTeocuitlapa");

describe("tilePages", () => {
  it("shows every English tile on one page", () => {
    const pages = tilePages(eng, stageLists(eng, 1).cumulativeStageBasedTileList);
    expect(pages).toHaveLength(1);
    expect(pages[0]).toEqual(eng.tiles);
  });

  it("gives each type of a multitype tile its own entry", () => {
    const multi = tpx.MULTITYPE_TILES[0];
    const shown = tilePages(tpx, stageLists(tpx, 1).cumulativeStageBasedTileList).flat().filter((t) => t.text === multi);
    expect(shown.map((t) => t.typeOfThisTileInstance)).toEqual(["C", "X"]);
  });

  it("leaves out space-and-dash tiles and silent placeholder consonants", () => {
    const [space, silent, ...rest] = eng.tiles;
    const lang = { ...eng, SAD: [space], SILENT_PLACEHOLDER_CONSONANTS: [silent] };
    expect(tilePages(lang, [space, silent, ...rest]).flat()).toEqual(rest);
  });

  it("starts a second page after 63 tiles", () => {
    const many = [...eng.tiles, ...eng.tiles];
    expect(tilePages(eng, many).map((p) => p.length)).toEqual([TILES_PER_PAGE, many.length - TILES_PER_PAGE]);
  });
});

describe("syllablePages", () => {
  it("shows every syllable once, 35 to a page", () => {
    const pages = syllablePages(tpx);
    expect(pages.flat()).toEqual(tpx.syllables);
    expect(pages).toHaveLength(Math.ceil(tpx.syllables.length / SYLLABLES_PER_PAGE));
  });
});

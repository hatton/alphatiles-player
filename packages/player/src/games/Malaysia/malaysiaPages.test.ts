import { describe, expect, it } from "vitest";
import { loadLanguage } from "../../test/languageAssets";
import { WORDS_PER_PAGE, rowColorIndex, wordPages } from "./malaysiaPages";

const eng = loadLanguage("engEnglish4");
const tpx = loadLanguage("tpxTeocuitlapa");

describe("wordPages", () => {
  it.each([eng, tpx])("shows every word of the stage once, in order, on full pages but the last", (lang) => {
    const pages = wordPages(lang, 1);
    expect(pages.flat()).toEqual(lang.wordStagesLists[0]);
    expect(pages.slice(0, -1).every((p) => p.length === WORDS_PER_PAGE)).toBe(true);
    expect(pages.at(-1)!.length).toBeGreaterThan(0);
  });

  it("has no empty last page when the words fill their pages exactly", () => {
    const lang = { ...eng, wordStagesLists: [eng.words.slice(0, 22)] };
    expect(wordPages(lang, 1).map((p) => p.length)).toEqual([11, 11]);
  });

  it("has one empty page when no word is new in the stage", () => {
    expect(wordPages({ ...eng, wordStagesLists: [[], []] }, 2)).toEqual([[]]);
  });
});

describe("rowColorIndex", () => {
  it("mirrors the colors around the middle row", () => {
    expect(Array.from({ length: WORDS_PER_PAGE }, (_, i) => rowColorIndex(i))).toEqual([0, 1, 2, 3, 4, 7, 4, 3, 2, 1, 0]);
  });
});

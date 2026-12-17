import { describe, expect, it } from "vitest";
import { chooseWord, parseWordIntoSyllables, parseWordIntoTiles, type LanguageModel, type Tile } from "../../model";
import { loadLanguage } from "../../test/languageAssets";
import { choiceCount, inHashSetOrder, initialTile, makeGeorgiaRound } from "./georgiaLogic";

const eng = loadLanguage("engEnglish4");
const tpx = loadLanguage("tpxTeocuitlapa");
const round = (lang: LanguageModel, level: number, mode: "T" | "S") => makeGeorgiaRound(lang, () => chooseWord(lang, 1, []), level, mode)!;

describe("makeGeorgiaRound", () => {
  it.each([
    [1, 6], [2, 12], [3, 18], [4, 6], [5, 12], [6, 18], [7, 6], [8, 12], [9, 18], [10, 6], [11, 12], [12, 18],
  ])("at level %i offers %i different choices, one of them right", (level, count) => {
    expect(choiceCount(level)).toBe(count);
    for (let n = 0; n < 15; n++) {
      for (const [lang, mode] of [[eng, "T"], [tpx, "T"], [tpx, "S"]] as const) {
        const r = round(lang, level, mode);
        expect(new Set(r.choices).size).toBe(count);
        expect(r.choices).toContain(r.correct);
      }
    }
  });

  it("asks for the tile or syllable that the word starts with", () => {
    for (let n = 0; n < 30; n++) {
      const t = round(tpx, 1, "T");
      expect(t.correct).toBe(parseWordIntoTiles(tpx, t.word.wordInLOP, t.word)[0].text);
      const s = round(tpx, 1, "S");
      expect(s.correct).toBe(parseWordIntoSyllables(tpx, s.word)[0].text);
    }
  });

  it.each([4, 5, 6])("at level %i always offers the distractors of the right answer", (level) => {
    for (let n = 0; n < 15; n++) {
      const t = round(eng, level, "T");
      expect(t.choices).toEqual(expect.arrayContaining(eng.tileMap.get(t.correct)!.distractors));
      const s = round(tpx, level, "S");
      expect(s.choices).toEqual(expect.arrayContaining(tpx.syllableMap.get(s.correct)!.distractors));
    }
  });

  it("passes over words that start with neither a consonant nor a vowel", () => {
    const CorV = eng.CorV.filter((t) => t.text !== "sh");
    const words = [eng.wordByLWC.get("sheep")!, eng.wordByLWC.get("act")!];
    expect(makeGeorgiaRound({ ...eng, CorV }, () => words.shift()!, 1, "T")!.word.wordInLWC).toBe("act");
  });

  it("gives up when no word will do", () => {
    expect(makeGeorgiaRound({ ...eng, CorV: [] }, () => eng.words[0], 1, "T")).toBeUndefined();
  });
});

describe("inHashSetOrder", () => {
  it("gives the order that the Android app showed for these eighteen English tiles", () => {
    const shown = "b c d f i j l o p ar r s t u v aw y z".split(" ");
    // "v" and "aw" take the same place, so the one that was found first stays first.
    expect(inHashSetOrder(["v", ...shown.filter((t) => t !== "v").sort()])).toEqual(shown);
  });
});

describe("initialTile", () => {
  const tile = (text: string, type: string): Tile => ({ ...eng.tiles[0], text, typeOfThisTileInstance: type });
  const [lv, c, pc, v] = [tile("เ", "LV"), tile("ก", "C"), tile("อ", "PC"), tile("า", "V")];

  it("at levels 1-6 is the first tile as written", () => {
    expect(initialTile([lv, c], 1)).toBe(lv);
  });
  it("at levels 7-12 skips a leading vowel, because it is pronounced after the consonant", () => {
    expect(initialTile([lv, c], 7)).toBe(c);
  });
  it("at levels 7-12 takes the vowel when the consonant is a silent placeholder", () => {
    expect(initialTile([lv, pc], 7)).toBe(lv);
    expect(initialTile([pc, v], 7)).toBe(v);
  });
});

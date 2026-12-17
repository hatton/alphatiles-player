import { describe, expect, it } from "vitest";
import { chooseWord, parseWordIntoSyllables, parseWordIntoTiles, standardizedWordText, type LanguageModel } from "../../model";
import { loadLanguage } from "../../test/languageAssets";
import { builtWord, isSolved, makeUnitedStatesRound, maxTiles, type Selections, type UnitedStatesRound } from "./unitedStatesLogic";

const eng = loadLanguage("engEnglish4");
const tpx = loadLanguage("tpxTeocuitlapa");
const round = (lang: LanguageModel, level: number, mode: "T" | "S" = "T") => makeUnitedStatesRound(lang, () => chooseWord(lang, 1, []), level, mode)!;
const solution = (r: UnitedStatesRound): Selections => r.pairs.map((p) => (p[0].correct ? 0 : 1));

describe("makeUnitedStatesRound", () => {
  it.each([[1, 5], [2, 7], [3, 9]])("at level %i picks words of at most %i tiles", (level, max) => {
    expect(maxTiles(level)).toBe(max);
    for (let n = 0; n < 40; n++) {
      for (const lang of [eng, tpx]) {
        const r = round(lang, level);
        expect(r.pairs.length).toBeLessThanOrEqual(max);
        expect(r.pairs).toHaveLength(parseWordIntoTiles(lang, r.word.wordInLOP, r.word).length);
      }
    }
  });

  it("pairs each tile with one of its distractors", () => {
    for (let n = 0; n < 20; n++) {
      const r = round(eng, 2);
      const tiles = parseWordIntoTiles(eng, r.word.wordInLOP, r.word);
      r.pairs.forEach((pair, i) => {
        expect(pair.find((p) => p.correct)!.text).toBe(tiles[i].text);
        expect(tiles[i].distractors).toContain(pair.find((p) => !p.correct)!.text);
      });
    }
  });

  it("in a syllable game has a pair for each syllable", () => {
    for (let n = 0; n < 20; n++) {
      const r = round(tpx, 1, "S");
      const syllables = parseWordIntoSyllables(tpx, r.word);
      expect(r.pairs.map((p) => p.find((x) => x.correct)!.text)).toEqual(syllables.map((s) => s.text));
      expect(isSolved(tpx, r, solution(r))).toBe(true);
    }
  });

  it("passes over a word with a syllable that the syllable list lacks", () => {
    const [first, second] = tpx.words.filter((w) => parseWordIntoSyllables(tpx, w).length === 2 && parseWordIntoTiles(tpx, w.wordInLOP, w).length <= 5);
    const syllableMap = new Map(tpx.syllableMap);
    syllableMap.delete(parseWordIntoSyllables(tpx, first)[1].text);
    const words = [first, ...tpx.words.filter((w) => w === second)];
    const r = makeUnitedStatesRound({ ...tpx, syllableMap }, () => words.shift() ?? second, 1, "S");
    expect(r?.word).not.toBe(first);
  });
});

describe("builtWord", () => {
  const r = makeUnitedStatesRound(eng, () => eng.wordByLWC.get("sheep")!, 1, "T")!;

  it("shows a blank for each pair that has no choice", () => {
    expect(builtWord(eng, r, [])).toBe("______");
    const first = solution(r)[0];
    expect(builtWord(eng, r, [first, undefined, undefined], 0)).toBe("sh____");
  });

  it("is solved only when every choice is right", () => {
    const right = solution(r);
    expect(builtWord(eng, r, right, 2)).toBe(standardizedWordText(eng, r.word));
    expect(isSolved(eng, r, right, 2)).toBe(true);
    for (let i = 0; i < right.length; i++) {
      const wrong = right.with(i, right[i] === 0 ? 1 : 0);
      expect(isSolved(eng, r, wrong, i)).toBe(false);
      expect(isSolved(eng, r, right.with(i, undefined), i)).toBe(false);
    }
  });
});

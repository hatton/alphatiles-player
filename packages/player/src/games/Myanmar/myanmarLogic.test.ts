import { describe, expect, it } from "vitest";
import { chooseWord, parseWordIntoTilesPreliminary, type LanguageModel } from "../../model";
import { loadLanguage } from "../../test/languageAssets";
import { SIZE, WORD_COUNT, chooseWords, findWord, lineBetween, makeBoard, pressTile, selectionMethod, type Board } from "./myanmarLogic";

const eng = loadLanguage("engEnglish4");
const tpx = loadLanguage("tpxTeocuitlapa");
const words = (lang: LanguageModel) => {
  const last: string[] = [];
  return chooseWords(lang, () => chooseWord(lang, 1, last))!;
};

/** Every line of cells on the board that spells the board's word `w` from start to end. */
function linesOf(lang: LanguageModel, board: Board, w: number): number[][] {
  const only = board.words.map((_, i) => i !== w);
  const lines: number[][] = [];
  for (let a = 0; a < SIZE * SIZE; a++) {
    for (let b = 0; b < SIZE * SIZE; b++) {
      const line = lineBetween(a, b);
      if (line && findWord(lang, board, only, line, false) === w) lines.push(line);
    }
  }
  return lines;
}

describe("chooseWords", () => {
  it.each([eng, tpx])("picks seven different words of three to seven tiles", (lang) => {
    for (let n = 0; n < 20; n++) {
      const seven = words(lang);
      expect(new Set(seven).size).toBe(WORD_COUNT);
      for (const w of seven) {
        const length = parseWordIntoTilesPreliminary(lang, w.wordInLOP, w).length;
        expect(length).toBeGreaterThanOrEqual(3);
        expect(length).toBeLessThanOrEqual(SIZE);
      }
    }
  });
  it("gives up when the stage has too few words", () => {
    expect(chooseWords(eng, () => eng.words[0])).toBeUndefined();
  });
});

describe("makeBoard", () => {
  it.each([1, 2, 3])("at level %i each placed word can be found, and every cell has a tile", (level) => {
    for (const lang of [eng, tpx]) {
      for (let n = 0; n < 5; n++) {
        const board = makeBoard(lang, words(lang), level);
        expect(board.tiles.filter(Boolean)).toHaveLength(SIZE * SIZE);
        board.placed.forEach((placed, w) => placed && expect(linesOf(lang, board, w).length).toBeGreaterThan(0));
      }
    }
  });

  it("at level 1 hides words only to the right and downward; at level 3 also in other directions", () => {
    const steps = (level: number) => {
      const seen = new Set<number>();
      for (let n = 0; n < 12; n++) {
        const board = makeBoard(eng, words(eng), level);
        board.placed.forEach((placed, w) => {
          const lines = placed ? linesOf(eng, board, w) : [];
          // A word that fillers happen to spell a second time tells nothing about placing.
          if (lines.length === 1) seen.add(lines[0][1] - lines[0][0]);
        });
      }
      return seen;
    };
    expect(steps(1)).toEqual(new Set([1, SIZE]));
    expect(steps(3)).toEqual(new Set([1, SIZE, SIZE - 1, SIZE + 1, -1, -SIZE - 1, -SIZE]));
  });
});

describe("selectionMethod", () => {
  const method = (value?: string) => selectionMethod({ ...eng, settings: new Map(value ? [["Selection Method for Word Search (Myanmar)", value]] : []) });
  it("is the language's setting, or pressing every tile without one", () => {
    expect(method("1")).toBe(1);
    expect(method("2")).toBe(2);
    expect(method()).toBe(2);
  });
});

describe("lineBetween", () => {
  it("runs along rows, columns and diagonals, in both directions", () => {
    expect(lineBetween(0, 3)).toEqual([0, 1, 2, 3]);
    expect(lineBetween(21, 0)).toEqual([21, 14, 7, 0]);
    expect(lineBetween(0, 16)).toEqual([0, 8, 16]);
    expect(lineBetween(14, 2)).toEqual([14, 8, 2]);
  });
  it("is nothing between cells that are not in line", () => {
    expect(lineBetween(0, 9)).toBeUndefined();
    expect(lineBetween(6, 7)).toBeUndefined();
    expect(lineBetween(5, 5)).toBeUndefined();
  });
});

describe("pressTile", () => {
  it("goes on only in the line of the first two tiles", () => {
    expect(pressTile([], 10)).toEqual([10]);
    expect(pressTile([10], 11)).toEqual([10, 11]);
    expect(pressTile([10], 12)).toBeUndefined();
    expect(pressTile([10, 11], 12)).toEqual([10, 11, 12]);
    expect(pressTile([10, 11], 18)).toBeUndefined();
    expect(pressTile([10, 11], 9)).toBeUndefined();
    expect(pressTile([5, 6], 7)).toBeUndefined();
  });
  it("takes back the last tile and ignores the earlier ones", () => {
    expect(pressTile([10, 11], 11)).toEqual([10]);
    expect(pressTile([10, 11], 10)).toEqual([10, 11]);
  });
});

describe("findWord", () => {
  const seven = words(eng);
  const board = makeBoard(eng, seven, 1);
  const w = board.placed.indexOf(true);
  const line = linesOf(eng, board, w)[0];
  const none = seven.map(() => false);

  it("finds a word once, and backward only when that is allowed", () => {
    expect(findWord(eng, board, none, line, false)).toBe(w);
    expect(findWord(eng, board, none.with(w, true), line, false)).toBe(-1);
    expect(findWord(eng, board, none, line.slice(0, -1), false)).toBe(-1);
    expect(findWord(eng, board, none, [...line].reverse(), true)).toBe(w);
  });
});

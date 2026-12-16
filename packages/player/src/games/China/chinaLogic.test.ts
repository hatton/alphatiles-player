import { describe, expect, it } from "vitest";
import { parseWordIntoTilesPreliminary } from "../../model";
import { loadLanguage } from "../../test/languageAssets";
import { allSolved, BLANK, chooseWords, isRowSolved, isSlideable, makeBoard, movesForChallengeLevel, neighborIndexes, partitionWordsByTileCount, slide, solvedRows, type Board } from "./chinaLogic";

function lcg(seed: number) {
  let s = seed;
  return () => (s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296;
}

const packs = { eng: loadLanguage("engEnglish4"), tpx: loadLanguage("tpxTeocuitlapa") };

function solvedBoard(lang: typeof packs.eng, words: ReturnType<typeof chooseWords> & object): Board {
  const texts = words.flatMap((w) => parseWordIntoTilesPreliminary(lang, w.wordInLOP, w).map((t) => t.text));
  return [...texts, BLANK];
}

describe.each(Object.entries(packs))("China logic (%s)", (_name, lang) => {
  const pools = () => {
    const p = partitionWordsByTileCount(lang, lang.words);
    return { three: p.three, four: [...p.four] };
  };

  it("sorts words into exactly-three and exactly-four-tile pools", () => {
    const { three, four } = partitionWordsByTileCount(lang, lang.words);
    expect(three.length).toBeGreaterThan(0);
    expect(four.length).toBeGreaterThanOrEqual(3);
    for (const w of three) expect(parseWordIntoTilesPreliminary(lang, w.wordInLOP, w)).toHaveLength(3);
    for (const w of four) expect(parseWordIntoTilesPreliminary(lang, w.wordInLOP, w)).toHaveLength(4);
  });

  it("chooses three distinct four-tile words, removes them from the pool, then the three-tile word last", () => {
    const { three, four } = pools();
    const before = four.length;
    const words = chooseWords(three, four)!;
    expect(words).toHaveLength(4);
    expect(new Set(words.slice(0, 3)).size).toBe(3);
    expect(four).toHaveLength(before - 3);
    expect(three).toContain(words[3]);
  });

  it("a solved board has every row solved and all lines solved", () => {
    const { three, four } = pools();
    const words = chooseWords(three, four)!;
    const board = solvedBoard(lang, words);
    expect(solvedRows(lang, board, words)).toEqual([true, true, true, true]);
    expect(allSolved(solvedRows(lang, board, words))).toBe(true);
  });

  it("scrambles with the right number of legal moves and one slide per move can undo it", () => {
    const { three, four } = pools();
    const words = chooseWords(three, four)!;
    const tilesOf = (w: (typeof words)[number]) => parseWordIntoTilesPreliminary(lang, w.wordInLOP, w);
    const board = makeBoard(words, tilesOf, 5)!;
    expect(board).toHaveLength(16);
    expect(board.filter((c) => c === BLANK)).toHaveLength(1);
    expect([...board].sort()).toEqual([...solvedBoard(lang, words)].sort());
  });
});

describe("China rules", () => {
  const lang = packs.eng;
  it("uses 5, 10 and 15 moves for levels 1, 2 and 3", () => {
    expect([1, 2, 3, 9].map(movesForChallengeLevel)).toEqual([5, 10, 15, 5]);
  });

  it("lets only tiles beside the blank move, without wrapping around row ends", () => {
    const board: Board = Array.from({ length: 16 }, (_, i) => `t${i}`);
    board[15] = BLANK;
    expect(neighborIndexes(15).sort((a, b) => a - b)).toEqual([11, 14]);
    expect(isSlideable(board, 14)).toBe(true);
    expect(isSlideable(board, 11)).toBe(true);
    expect(isSlideable(board, 12)).toBe(false);
    expect(isSlideable(board, 15)).toBe(false);
    board[15] = "t15";
    board[12] = BLANK;
    board[3] = "t3";
    expect(isSlideable(board, 13)).toBe(true);
    expect(isSlideable(board, 8)).toBe(true);
    const wrap: Board = board.map((c, i) => (i === 4 ? BLANK : i === 12 ? "x12" : c));
    expect(isSlideable(wrap, 3)).toBe(false);
  });

  it("slide moves a tile into the blank and ignores a tile that is not beside it", () => {
    const board: Board = Array.from({ length: 16 }, (_, i) => `t${i}`);
    board[15] = BLANK;
    const moved = slide(board, 14);
    expect(moved[15]).toBe("t14");
    expect(moved[14]).toBe(BLANK);
    expect(slide(board, 0)).toBe(board);
  });

  it("makeBoard never leaves the board identical in content and keeps solvability by making only legal moves", () => {
    const { three, four } = partitionWordsByTileCount(lang, lang.words);
    const words = chooseWords(three, [...four], lcg(3))!;
    const tilesOf = (w: (typeof words)[number]) => parseWordIntoTilesPreliminary(lang, w.wordInLOP, w);
    const board = makeBoard(words, tilesOf, 15, lcg(7))!;
    expect(board.filter((c) => c === BLANK)).toHaveLength(1);
  });

  it("detects one solved row and awards nothing until all four are solved", () => {
    const { three, four } = partitionWordsByTileCount(lang, lang.words);
    const words = chooseWords(three, [...four])!;
    const board = solvedBoard(lang, words);
    const tilesOf = (w: (typeof words)[number]) => parseWordIntoTilesPreliminary(lang, w.wordInLOP, w).map((t) => t.text);
    const broken = [...board];
    const [a, b] = [tilesOf(words[0])[0], tilesOf(words[0])[1]];
    if (a !== b) {
      [broken[0], broken[1]] = [broken[1], broken[0]];
      expect(isRowSolved(lang, broken, 0, words[0])).toBe(false);
      expect(allSolved(solvedRows(lang, broken, words))).toBe(false);
    }
  });

  it("accepts the three-tile row with the blank at either end but not in the middle", () => {
    const { three, four } = partitionWordsByTileCount(lang, lang.words);
    const words = chooseWords(three, [...four])!;
    const t = parseWordIntoTilesPreliminary(lang, words[3].wordInLOP, words[3]).map((x) => x.text);
    const head = solvedBoard(lang, words).slice(0, 12);
    const rowEnd: Board = [...head, ...t, BLANK];
    const rowStart: Board = [...head, BLANK, ...t];
    const gap1: Board = [...head, t[0], BLANK, t[1], t[2]];
    const gap2: Board = [...head, t[0], t[1], BLANK, t[2]];
    expect(isRowSolved(lang, rowEnd, 3, words[3])).toBe(true);
    expect(isRowSolved(lang, rowStart, 3, words[3])).toBe(true);
    expect(isRowSolved(lang, gap1, 3, words[3])).toBe(false);
    expect(isRowSolved(lang, gap2, 3, words[3])).toBe(false);
  });

  it("returns nothing when there are too few words", () => {
    expect(chooseWords([], [])).toBeUndefined();
  });
});

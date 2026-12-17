import { describe, expect, it } from "vitest";
import { loadLanguage } from "../../test/languageAssets";
import { CARDS_ON_BOARD, LINES, deal, deckSize, findLoteria, isRightCard } from "./italyLogic";

const eng = loadLanguage("engEnglish4");

describe("deckSize", () => {
  const size = (value?: string) => deckSize({ ...eng, settings: new Map(value === undefined ? [] : [["18. Italy Deck Size (Lotería)", value]]) });
  it("is the language's setting, at least the 16 cards of the board, and 54 without a setting", () => {
    expect(size("30")).toBe(30);
    expect(size("5")).toBe(16);
    expect(size()).toBe(54);
  });
});

describe("deal", () => {
  it("calls each word of the deck once, among them every word of the board", () => {
    const { board, deck } = deal(eng.words, 54)!;
    expect(new Set(deck).size).toBe(54);
    expect(new Set(board).size).toBe(CARDS_ON_BOARD);
    expect(deck).toEqual(expect.arrayContaining(board));
  });
  it("needs as many words as the deck has cards", () => {
    expect(deal(eng.words.slice(0, 53), 54)).toBeUndefined();
  });
});

describe("isRightCard", () => {
  const { board } = deal(eng.words, 54)!;
  const none = board.map(() => false);
  it("accepts the called word's card until it has a bean", () => {
    expect(isRightCard(board, none, 3, board[3])).toBe(true);
    expect(isRightCard(board, none, 2, board[3])).toBe(false);
    expect(isRightCard(board, none.with(3, true), 3, board[3])).toBe(false);
  });
});

describe("findLoteria", () => {
  const beans = (...cards: number[]) => Array.from({ length: 16 }, (_, i) => cards.includes(i));
  it("finds a full row, column or diagonal", () => {
    expect(LINES).toHaveLength(10);
    expect(findLoteria(beans(4, 5, 6, 7))).toEqual([4, 5, 6, 7]);
    expect(findLoteria(beans(0, 2, 6, 10, 14))).toEqual([2, 6, 10, 14]);
    expect(findLoteria(beans(0, 5, 10, 15))).toEqual([0, 5, 10, 15]);
    expect(findLoteria(beans(3, 6, 9, 12))).toEqual([3, 6, 9, 12]);
  });
  it("finds none in four beans that are not in line", () => {
    expect(findLoteria(beans(0, 1, 2, 7))).toBeUndefined();
    expect(findLoteria(beans(3, 4, 5, 6))).toBeUndefined();
  });
});

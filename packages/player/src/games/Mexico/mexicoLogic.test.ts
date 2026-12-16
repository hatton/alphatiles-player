import { describe, expect, it } from "vitest";
import { chooseWord } from "../../model";
import { loadLanguage, sequence } from "../../test/languageAssets";
import {
  cardCountForLevel,
  makeMemoryCards,
  mismatchDelayMs,
  pairColor,
  resolvePair,
  selectCard,
  stripInstructionCharacters,
} from "./mexicoLogic";

const eng = loadLanguage("engEnglish4");
const tpx = loadLanguage("tpxTeocuitlapa");

describe("cardCountForLevel", () => {
  it("gives 6, 8, 12, 16 and 20 cards for levels 1 to 5", () => {
    expect([1, 2, 3, 4, 5].map(cardCountForLevel)).toEqual([6, 8, 12, 16, 20]);
  });
  it("falls back to 6 cards", () => {
    expect(cardCountForLevel(9)).toBe(6);
  });
});

describe("makeMemoryCards", () => {
  for (const [name, lang, level] of [["engEnglish4", eng, 1], ["engEnglish4", eng, 5], ["tpxTeocuitlapa", tpx, 3]] as const) {
    it(`${name} level ${level}: every word appears once as text and once as picture`, () => {
      const last: string[] = [];
      const count = cardCountForLevel(level);
      const stage = lang.wordStagesLists.length;
      const cards = makeMemoryCards(() => chooseWord(lang, stage, last), count)!;
      expect(cards).toHaveLength(count);
      const words = new Set(cards.map((c) => c.wordInLWC));
      expect(words.size).toBe(count / 2);
      for (const w of words) {
        expect(cards.filter((c) => c.wordInLWC === w).map((c) => c.kind).sort()).toEqual(["IMAGE", "TEXT"]);
      }
    });
  }

  it("skips repeated words and gives up when the stage has too few", () => {
    const word = eng.words[0];
    expect(makeMemoryCards(() => word, 6)).toBeUndefined();
    const other = eng.words.slice(0, 3);
    let i = 0;
    const picks = [0, 0, 1, 1, 2];
    const cards = makeMemoryCards(() => other[picks[i++]], 6)!;
    expect(new Set(cards.map((c) => c.wordInLWC)).size).toBe(3);
  });

  it("shuffles with the random source", () => {
    const words = eng.words.slice(0, 3);
    let i = 0;
    const a = makeMemoryCards(() => words[i++ % 3], 6, sequence(0.0))!;
    i = 0;
    const b = makeMemoryCards(() => words[i++ % 3], 6, sequence(0.99))!;
    expect(a.map((c) => c.wordInLWC + c.kind)).not.toEqual(b.map((c) => c.wordInLWC + c.kind));
  });
});

describe("selecting and resolving", () => {
  const w = eng.words;
  const mk = () =>
    makeMemoryCards(
      (() => {
        let i = 0;
        return () => w[i++];
      })(),
      6,
      () => 0.5,
    )!;

  it("ignores a card that is already selected or paired", () => {
    const cards = selectCard(mk(), 0);
    expect(selectCard(cards, 0)).toBe(cards);
    const paired = cards.map((c) => ({ ...c, state: "PAIRED" as const }));
    expect(selectCard(paired, 1)).toBe(paired);
  });

  it("pairs two cards of the same word and ends the board with the last pair", () => {
    let cards = mk();
    const pairs = [...new Set(cards.map((c) => c.wordInLWC))];
    for (const [n, word] of pairs.entries()) {
      const [a, b] = cards.flatMap((c, i) => (c.wordInLWC === word ? [i] : []));
      cards = selectCard(selectCard(cards, a), b);
      const r = resolvePair(cards)!;
      expect(r.matched).toBe(true);
      expect(r.boardDone).toBe(n === pairs.length - 1);
      cards = r.cards;
    }
    expect(cards.every((c) => c.state === "PAIRED")).toBe(true);
  });

  it("flips two different words back", () => {
    let cards = mk();
    const b = cards.findIndex((c) => c.wordInLWC !== cards[0].wordInLWC);
    cards = selectCard(selectCard(cards, 0), b);
    const r = resolvePair(cards)!;
    expect(r.matched).toBe(false);
    expect(r.boardDone).toBe(false);
    expect(r.cards.every((c) => c.state === "UNSELECTED")).toBe(true);
  });

  it("does not resolve with one card up", () => {
    expect(resolvePair(selectCard(mk(), 0))).toBeUndefined();
  });
});

describe("helpers", () => {
  it("reads the mismatch delay and defaults to 0", () => {
    expect(mismatchDelayMs(new Map())).toBe(0);
    expect(mismatchDelayMs(new Map([["View memory cards for _ milliseconds", "1500"]]))).toBe(1500);
    expect(mismatchDelayMs(new Map([["View memory cards for _ milliseconds", ""]]))).toBe(0);
  });
  it("colors a pair by its first card's place modulo 5", () => {
    const colors = ["a", "b", "c", "d", "e", "f"];
    expect(pairColor(colors, 7)).toBe("c");
  });
  it("strips syllable and tile break marks", () => {
    expect(stripInstructionCharacters("sun.b#urn")).toBe("sunburn");
  });
});

import { describe, expect, it } from "vitest";
import { loadLanguage } from "../../test/languageAssets";
import { keyMarks, markGuess, outcome, prepareChile } from "./chileLogic";

const eng = loadLanguage("engEnglish4");
const tpx = loadLanguage("tpxTeocuitlapa");
const mark = (guess: string, secret: string) =>
  markGuess([...guess], [...secret]).map((m) => ({ right: "R", elsewhere: "e", absent: "-" })[m]).join("");

describe("prepareChile", () => {
  it("takes only the words of the lengths that the language sets", () => {
    const lengths = (words: string[][]) => [...new Set(words.map((w) => w.length))].sort();
    expect(lengths(prepareChile(eng, 1).words)).toEqual([4, 5, 6]);
    expect(lengths(prepareChile(tpx, 1).words)).toEqual([5]);
  });

  it("has a key, in alphabet order, for every tile of those words and no other", () => {
    for (const lang of [eng, tpx]) {
      const { words, keys } = prepareChile(lang, 1);
      expect(new Set(keys)).toEqual(new Set(words.flat()));
      const order = keys.map((k) => lang.tiles.findIndex((t) => t.text === k));
      expect(order).toEqual([...order].sort((a, b) => a - b));
    }
  });

  it("allows the language's number of guesses, and one fewer at each higher level", () => {
    expect([1, 2, 3].map((level) => prepareChile(eng, level).guesses)).toEqual([7, 6, 5]);
    expect(prepareChile(tpx, 1).guesses).toBe(6);
  });

  it("leaves out words that need a fifty-first key", () => {
    const tiles = Array.from({ length: 60 }, (_, i) => ({ ...eng.tiles[0], text: String.fromCharCode(0x4e00 + i) }));
    const words = Array.from({ length: 15 }, (_, i) => ({ ...eng.words[0], wordInLOP: tiles.slice(i * 4, i * 4 + 4).map((t) => t.text).join("") }));
    const data = prepareChile({ ...eng, tiles, tileMap: new Map(tiles.map((t) => [t.text, t])), words }, 1);
    expect(data.keys).toHaveLength(50);
    expect(data.words).toHaveLength(12);
  });
});

describe("markGuess", () => {
  it.each([
    ["abcd", "abcd", "RRRR"],
    ["dcba", "abcd", "eeee"],
    ["wxyz", "abcd", "----"],
    ["aaxx", "abcd", "R---"],
    ["xaax", "abca", "-ee-"],
    ["xaaa", "abcd", "-e--"],
    ["aabb", "bxab", "e-eR"],
  ])("marks %s against %s as %s", (guess, secret, expected) => {
    expect(mark(guess, secret)).toBe(expected);
  });
});

describe("keyMarks", () => {
  it("keeps the best that any guess showed of a key", () => {
    const marks = keyMarks([["b", "a", "x"], ["a", "b", "x"], ["b", "a", "x"]], ["a", "c", "b"]);
    expect(Object.fromEntries(marks)).toEqual({ a: "right", b: "elsewhere", x: "absent" });
  });
});

describe("outcome", () => {
  const secret = ["a", "b"];
  it("is won by the right word, even at the last guess, and lost when the guesses run out", () => {
    expect(outcome([], secret, 2)).toBe("playing");
    expect(outcome([["b", "a"]], secret, 2)).toBe("playing");
    expect(outcome([["b", "a"], ["a", "b"]], secret, 2)).toBe("won");
    expect(outcome([["b", "a"], ["a", "a"]], secret, 2)).toBe("lost");
  });
});

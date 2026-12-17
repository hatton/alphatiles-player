import { describe, expect, it } from "vitest";
import { chooseWord } from "../../model";
import { loadLanguage } from "../../test/languageAssets";
import { finishedTiles, isSolved, join, makeJapanRound, maxTiles, separate, splitWord } from "./japanLogic";

const tpx = loadLanguage("tpxTeocuitlapa");
const T = true;
const F = false;

/** "ab|c" gives the links of tiles a, b and c with b and c apart. */
const links = (s: string) => [...s].flatMap((ch, i) => (ch === "|" || i === s.length - 1 ? [] : [s[i + 1] === "|"]));

describe("splitWord", () => {
  it("puts a break where the word list has a dot, for every word of the sample language", () => {
    for (const word of tpx.words) {
      const r = splitWord(tpx, word)!;
      const text = r.tiles.map((t, i) => t.text + (r.breaks[i] ? "." : "")).join("");
      expect(text).toBe(word.wordInLOP);
    }
  });

  it("leaves out space-and-dash tiles", () => {
    const word = tpx.words.find((w) => splitWord(tpx, w)!.tiles.length === 4)!;
    const SAD = [splitWord(tpx, word)!.tiles[1]];
    expect(splitWord({ ...tpx, SAD }, word)!.tiles.length).toBeLessThan(4);
  });
});

describe("makeJapanRound", () => {
  it.each([1, 2])("at level %i picks a word of two tiles or more that fits the level", (level) => {
    for (let n = 0; n < 60; n++) {
      const { tiles } = makeJapanRound(tpx, () => chooseWord(tpx, 1, []), level)!;
      expect(tiles.length).toBeGreaterThanOrEqual(2);
      expect(tiles.length).toBeLessThanOrEqual(maxTiles(level));
    }
  });

  it("passes over a word that is too long for level 1 and takes it at level 2", () => {
    const long = tpx.words.find((w) => splitWord(tpx, w)!.tiles.length > 7)!;
    expect(makeJapanRound(tpx, () => long, 1)).toBeUndefined();
    expect(makeJapanRound(tpx, () => long, 2)!.word).toBe(long);
  });
});

describe("joining and separating", () => {
  it("joins the tiles at the sides of a link", () => {
    expect(join([T, T, T], 1)).toEqual([T, F, T]);
  });
  it("separates a tile from the one before it first, then from the one after it", () => {
    expect(separate([F, F], 1)).toEqual([T, F]);
    expect(separate([T, F], 1)).toEqual([T, T]);
    expect(separate([F, F], 0)).toEqual([T, F]);
    expect(separate([F, F], 2)).toEqual([F, T]);
    expect(separate([T, T], 1)).toEqual([T, T]);
  });
});

describe("progress", () => {
  const breaks = links("ab|cd|e");
  it("is solved when the tiles are joined into exactly the word's syllables", () => {
    expect(isSolved(links("ab|cd|e"), breaks)).toBe(true);
    expect(isSolved(links("a|b|cd|e"), breaks)).toBe(false);
    expect(isSolved(links("ab|cde"), breaks)).toBe(false);
  });
  it.each([
    ["a|b|c|d|e", [F, F, F, F, T]],
    ["ab|c|d|e", [T, T, F, F, T]],
    ["a|b|cd|e", [F, F, T, T, T]],
    ["ab|c|de", [T, T, F, F, F]],
    ["abcde", [F, F, F, F, F]],
  ])("with the tiles as %s, finishes only the syllables that are joined just right", (state, expected) => {
    expect(finishedTiles(links(state), breaks)).toEqual(expected);
  });
});

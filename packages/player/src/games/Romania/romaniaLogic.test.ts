import { describe, expect, it } from "vitest";
import { parseWordIntoTiles, stageLists, type LanguageModel, type Word } from "../../model";
import { loadLanguage } from "../../test/languageAssets";
import { alphabetStops, highlightTile, startsWithTile, wrap } from "./romaniaLogic";

const eng = loadLanguage("engEnglish4");
const tpx = loadLanguage("tpxTeocuitlapa");
const stops = (lang: LanguageModel) => alphabetStops(lang, stageLists(lang, 1).cumulativeStageBasedTileList);
const withScan = (lang: LanguageModel, scan: string): LanguageModel => ({
  ...lang,
  settings: new Map([...lang.settings, ["1. Game 001 Scan Setting", scan]]),
});
const firstTile = (lang: LanguageModel, w: Word) => parseWordIntoTiles(lang, w.wordInLOP, w)[0].text;

describe("alphabetStops", () => {
  it("with scan setting 1, visits in order the tiles that start a word, each with exactly those words", () => {
    const list = stops(eng);
    const order = list.map((s) => eng.tiles.indexOf(s.tile));
    expect(order).toEqual([...order].sort((a, b) => a - b));
    const starters = new Set(eng.words.map((w) => firstTile(eng, w)));
    expect(new Set(list.map((s) => s.tile.text))).toEqual(starters);
    for (const s of list) expect(s.words.every((w) => firstTile(eng, w) === s.tile.text)).toBe(true);
    expect(list.reduce((n, s) => n + s.words.length, 0)).toBe(eng.words.length);
  });

  it("with scan setting 2, also visits a tile that occurs only later in words, as not initial", () => {
    const one = new Set(stops(eng).map((s) => s.tile.text));
    const added = stops(withScan(eng, "2")).filter((s) => !one.has(s.tile.text));
    expect(added.length).toBeGreaterThan(0);
    for (const s of added) {
      expect(s.initial).toBe(false);
      expect(startsWithTile(eng, s, s.words[0])).toBe(false);
    }
  });

  it("with scan setting 3, gives each tile every word that contains it, and tells the initial ones apart", () => {
    const e = stops(withScan(eng, "3")).find((s) => s.tile.text === "e")!;
    expect(e.words.every((w) => parseWordIntoTiles(eng, w.wordInLOP, w).some((t) => t.text === "e"))).toBe(true);
    for (const w of e.words) expect(startsWithTile(eng, e, w)).toBe(firstTile(eng, w) === "e");
    expect(e.words.some((w) => startsWithTile(eng, e, w))).toBe(true);
    expect(e.words.some((w) => !startsWithTile(eng, e, w))).toBe(true);
  });

  it("visits a multitype tile once when the language does not differentiate types", () => {
    const multi = tpx.MULTITYPE_TILES[0];
    const count = (lang: LanguageModel) => stops(withScan(lang, "3")).filter((s) => s.tile.text === multi).length;
    expect(count({ ...tpx, differentiatesTileTypes: false })).toBe(1);
  });
});

describe("wrap", () => {
  it("goes around both ends", () => {
    expect(wrap(4, 1, 5)).toBe(0);
    expect(wrap(0, -1, 5)).toBe(4);
    expect(wrap(0, 1, 1)).toBe(0);
  });
});

describe("highlightTile", () => {
  const word = tpx.words.find((w) => {
    const t = parseWordIntoTiles(tpx, w.wordInLOP, w);
    return t.length > 2 && t.slice(1).some((x) => x.text === t[0].text);
  })!;
  const tiles = parseWordIntoTiles(tpx, word.wordInLOP, word);
  const set = (initial: string, later: string): LanguageModel => ({
    ...tpx,
    settings: new Map([["a. Bold Non-Initial Focus Tiles", later], ["b. Bold Initial Focus Tiles", initial]]),
  });
  const marks = (lang: LanguageModel) => highlightTile(lang, word, tiles[0]).filter((s) => s.highlighted).length;

  it("keeps the whole word and highlights the tile where the settings ask", () => {
    expect(highlightTile(set("TRUE", "TRUE"), word, tiles[0]).map((s) => s.text).join("")).toBe(tiles.map((t) => t.text).join(""));
    expect(marks(set("FALSE", "FALSE"))).toBe(0);
    expect(highlightTile(set("TRUE", "FALSE"), word, tiles[0])[0]).toEqual({ text: tiles[0].text, highlighted: true });
    expect(highlightTile(set("FALSE", "TRUE"), word, tiles[0])[0].highlighted).toBe(false);
    expect(marks(set("FALSE", "TRUE"))).toBeGreaterThan(0);
  });
});

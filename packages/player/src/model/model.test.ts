import { describe, expect, it } from "vitest";
import { loadLanguage } from "../test/languageAssets";
import { chooseWord, combineTilesToMakeWord, parseWordIntoTiles, standardizedWordText, type LanguageModel } from ".";

const eng = loadLanguage("engEnglish4");
const tpx = loadLanguage("tpxTeocuitlapa");

const word = (lang: LanguageModel, lwc: string) => {
  const w = lang.wordByLWC.get(lwc);
  if (!w) throw new Error(`no word ${lwc}`);
  return w;
};
const parse = (lang: LanguageModel, lwc: string) => {
  const w = word(lang, lwc);
  return parseWordIntoTiles(lang, w.wordInLOP, w);
};
const texts = (lang: LanguageModel, lwc: string) => parse(lang, lwc).map((t) => t.text);
const types = (lang: LanguageModel, lwc: string) => parse(lang, lwc).map((t) => t.typeOfThisTileInstance);

describe("buildLanguageModel", () => {
  it("makes one tile per type of a multitype tile and lists it as multitype", () => {
    const ns = tpx.tiles.filter((t) => t.text === "n");
    expect(ns.map((t) => t.typeOfThisTileInstance)).toEqual(["C", "X"]);
    expect(tpx.MULTITYPE_TILES).toEqual(["n"]);
    expect(tpx.CONSONANTS.some((t) => t.text === "n")).toBe(false);
    expect(eng.MULTITYPE_TILES).toEqual([]);
  });

  it("sorts tiles into consonants and vowels by type", () => {
    expect(eng.CONSONANTS.map((t) => t.text)).toContain("ch");
    expect(eng.VOWELS.map((t) => t.text)).toContain("ee");
    expect(eng.VOWELS.every((t) => t.tileType === "V")).toBe(true);
  });

  it("reads settings by the part of their label", () => {
    expect(tpx.differentiatesTileTypes).toBe(true);
    expect(eng.differentiatesTileTypes).toBe(false);
    expect(eng.stageCorrespondenceRatio).toBe(0.75);
    expect(eng.after12checkedTrackers).toBe(3);
    expect(eng.placeholderCharacter).toBe(" ");
    expect(eng.scriptDirection).toBe("LTR");
  });

  it("reads the words, games and colors", () => {
    expect(eng.words.length).toBe(328);
    expect(word(tpx, "culebra")).toMatchObject({ wordInLOP: "a̱.bu̱nꞌ", duration: 1474, mixedDefs: "X" });
    expect(eng.games[63]).toMatchObject({ number: "64", country: "Peru", level: "1", color: "3" });
    expect(eng.colors[3]).toBe("#4CAF50");
  });

  it("puts every word in stage 1 when the tiles have no stages", () => {
    expect(eng.wordStagesLists[0].length).toBe(eng.words.length);
    expect(tpx.wordStagesLists[0].length).toBe(tpx.words.length);
  });

  it("reads syllables only when a game uses them", () => {
    expect(tpx.hasSyllableGames).toBe(true);
    expect(tpx.syllableMap.get("a")?.audioName).toBe("zs_a");
    expect(eng.syllables).toEqual([]);
  });
});

describe("parseWordIntoTiles", () => {
  it("takes the longest tile that matches", () => {
    expect(texts(eng, "church")).toEqual(["ch", "ur", "ch"]);
    expect(texts(eng, "sheep")).toEqual(["sh", "ee", "p"]);
    expect(texts(eng, "cart")).toEqual(["c", "ar", "t"]);
  });

  it("matches tiles that hold combining marks and skips syllable breaks", () => {
    expect(texts(tpx, "culebra")).toEqual(["a̱", "b", "u̱", "n", "ꞌ"]);
    expect(texts(tpx, "canya")).toEqual(["nd", "i", "i", "n"]);
  });

  it("gives a multitype tile the type that the MixedTypes column names", () => {
    expect(types(tpx, "culebra")[3]).toBe("X");
    expect(types(tpx, "padre")).toEqual(["V", "C", "V"]);
    expect(types(tpx, "vidrio")).toEqual(["C", "V", "C", "V", "X", "X"]);
    expect(types(tpx, "canya")[3]).toBe("X");
  });

  it("gives a multitype tile the audio of its type", () => {
    expect(parse(tpx, "culebra")[3].audioForThisTileType).toBe("zz_e_nasal");
    expect(parse(tpx, "padre")[1].audioForThisTileType).toBe("zz_n");
  });

  it("parses a misspelling, keeping the word's types where the tiles match", () => {
    const w = word(tpx, "vidrio");
    const tiles = parseWordIntoTiles(tpx, "niwonꞌ", w);
    expect(tiles.map((t) => t.text)).toEqual(["n", "i", "w", "o", "n", "ꞌ"]);
    expect(tiles[4].typeOfThisTileInstance).toBe("X");
  });
});

describe("combineTilesToMakeWord", () => {
  it("rebuilds every word of both languages from its tiles, without syllable breaks", () => {
    for (const lang of [eng, tpx]) {
      for (const w of lang.words) {
        expect(standardizedWordText(lang, w)).toBe(w.wordInLOP.replace(/[.#]/g, ""));
      }
    }
  });

  it("joins a copy of the tiles with one tile replaced", () => {
    const w = word(eng, "sheep");
    const tiles = parseWordIntoTiles(eng, w.wordInLOP, w);
    tiles[1] = { ...eng.tileMap.get("i")! };
    expect(combineTilesToMakeWord(eng, tiles, w, 1)).toBe("ship");
  });
});

describe("chooseWord", () => {
  it("does not repeat one of the last twelve words", () => {
    const last: string[] = [];
    const seen: string[] = [];
    for (let i = 0; i < 40; i++) seen.push(chooseWord(eng, 1, last).wordInLOP);
    for (let i = 12; i < seen.length; i++) expect(seen.slice(i - 12, i)).not.toContain(seen[i]);
    expect(last.length).toBe(12);
  });
});

import { describe, expect, it } from "vitest";
import { parseWordIntoTiles, type LanguageModel } from "../../model";
import { loadLanguage, sequence } from "../../test/languageAssets";
import { chooseBlankTileIndex, makeBrazilRound, makeSyllableRound, makeTileRound, syllableChoices, tileChoices } from "./brazilRound";

const eng = loadLanguage("engEnglish4");
const tpx = loadLanguage("tpxTeocuitlapa");

const tilesOf = (lang: LanguageModel, lwc: string) => {
  const word = lang.wordByLWC.get(lwc)!;
  return { word, tiles: parseWordIntoTiles(lang, word.wordInLOP, word) };
};

describe("chooseBlankTileIndex", () => {
  it("blanks a vowel at levels 1-3 and a consonant at levels 4-6", () => {
    const { tiles } = tilesOf(eng, "cart");
    expect(tiles.map((t) => t.text)).toEqual(["c", "ar", "t"]);
    for (let n = 0; n < 20; n++) {
      for (const level of [1, 2, 3]) expect(chooseBlankTileIndex(eng, tiles, level)).toBe(1);
      for (const level of [4, 5, 6]) expect([0, 2]).toContain(chooseBlankTileIndex(eng, tiles, level));
    }
  });

  it("returns -1 when the word has no tile of the level's kind", () => {
    const { tiles } = tilesOf(eng, "cart");
    expect(chooseBlankTileIndex(eng, tiles, 7)).toBe(-1);
  });
});

describe("makeTileRound", () => {
  it("shows the word with the blanked tile as __ and offers the blanked tile", () => {
    const { word, tiles } = tilesOf(eng, "cart");
    const r = makeTileRound(eng, word, tiles, 1)!;
    expect(r.wordWithBlank).toBe("c__t");
    expect(r.correctText).toBe("ar");
    expect(r.choices).toHaveLength(4);
    expect(r.choices).toContain("ar");
    expect(r.largeGrid).toBe(false);
  });

  it("blanks a consonant at level 4", () => {
    const { word, tiles } = tilesOf(eng, "cart");
    const r = makeTileRound(eng, word, tiles, 4, sequence(0))!;
    expect(r.wordWithBlank).toBe("__art");
    expect(r.correctText).toBe("c");
  });

  it("uses the 15-button grid at levels 3 and 6", () => {
    const { word, tiles } = tilesOf(eng, "cart");
    expect(makeTileRound(eng, word, tiles, 3)!.largeGrid).toBe(true);
    expect(makeTileRound(eng, word, tiles, 6)!.largeGrid).toBe(true);
  });
});

describe("tileChoices", () => {
  const ar = eng.tileMap.get("ar")!;
  const c = eng.tileMap.get("c")!;

  it("at level 1 offers four different vowels, one of them the answer", () => {
    for (let n = 0; n < 50; n++) {
      const choices = tileChoices(eng, ar, 1);
      expect(choices).toHaveLength(4);
      expect(new Set(choices).size).toBe(4);
      expect(choices).toContain("ar");
      for (const t of choices) expect(eng.VOWELS.map((v) => v.text)).toContain(t);
    }
  });

  it("at level 4 offers four different consonants, one of them the answer", () => {
    for (let n = 0; n < 50; n++) {
      const choices = tileChoices(eng, c, 4);
      expect(new Set(choices).size).toBe(4);
      expect(choices).toContain("c");
      for (const t of choices) expect(eng.CONSONANTS.map((v) => v.text)).toContain(t);
    }
  });

  it("at levels 2 and 5 offers the answer and its three distractors", () => {
    expect([...tileChoices(eng, ar, 2)].sort()).toEqual(["a", "ar", "er", "or"]);
    expect([...tileChoices(eng, c, 5)].sort()).toEqual(["c", "ch", "g", "s"]);
  });

  it("at levels 3 and 6 offers every tile of the kind, at most 15, the answer among them", () => {
    for (let n = 0; n < 50; n++) {
      const vowels = tileChoices(eng, ar, 3);
      expect(vowels).toHaveLength(Math.min(15, eng.VOWELS.length));
      expect(new Set(vowels).size).toBe(vowels.length);
      expect(vowels).toContain("ar");
      const consonants = tileChoices(eng, c, 6);
      expect(consonants).toHaveLength(Math.min(15, eng.CONSONANTS.length));
      expect(consonants).toContain("c");
    }
  });
});

describe("syllable games", () => {
  it("shows the word with the blanked syllable as __", () => {
    const word = tpx.wordByLOP.get("a̱.ga")!;
    const r = makeSyllableRound(tpx, word, 1, sequence(0.99))!;
    expect(r.wordWithBlank).toBe("a̱__");
    expect(r.correctText).toBe("ga");
    expect(r.largeGrid).toBe(false);
  });

  it("at level 1 offers four different syllables, one of them the answer", () => {
    const answer = tpx.syllableMap.get("ga")!;
    for (let n = 0; n < 50; n++) {
      const choices = syllableChoices(tpx, answer, 1);
      expect(choices).toHaveLength(4);
      expect(new Set(choices).size).toBe(4);
      expect(choices).toContain("ga");
    }
  });

  it("at level 2 offers the syllable and its three distractors", () => {
    const answer = tpx.syllableMap.get("a")!;
    expect(answer.distractors).toHaveLength(3);
    expect([...syllableChoices(tpx, answer, 2)].sort()).toEqual([answer.text, ...answer.distractors].sort());
  });

  it("makeBrazilRound plays syllable rounds over the stage's words", () => {
    for (let n = 0; n < 30; n++) {
      const word = tpx.words[n];
      const r = makeBrazilRound(tpx, () => word, (w) => parseWordIntoTiles(tpx, w.wordInLOP, w), 2, "S");
      expect(r.wordWithBlank).toContain("__");
      expect(r.choices).toContain(r.correctText);
      expect(r.wordWithBlank.replace("__", r.correctText)).toBe(word.wordInLOP.replace(/[.#]/g, ""));
    }
  });
});

describe("makeBrazilRound", () => {
  it("skips words that have no tile of the level's kind", () => {
    const words = [eng.wordByLWC.get("cart")!, eng.wordByLWC.get("act")!];
    let i = 0;
    const parse = (w: (typeof words)[0]) => parseWordIntoTiles(eng, w.wordInLOP, w);
    const noTones = () => makeBrazilRound(eng, () => words[i++ % 2], parse, 7, "T");
    expect(noTones).toThrow(/challenge level 7/);
    const lessons = [eng.wordByLWC.get("cart")!];
    const r = makeBrazilRound(eng, () => lessons[0], parse, 4, "T");
    expect(["c", "t"]).toContain(r.correctText);
  });

  it("every tpx and eng tile round reassembles to the word when the answer fills the blank", () => {
    for (const lang of [eng, tpx]) {
      for (const level of [1, 2, 3, 4, 5, 6]) {
        for (const word of lang.words.slice(0, 40)) {
          const tiles = parseWordIntoTiles(lang, word.wordInLOP, word);
          const r = makeTileRound(lang, word, tiles, level);
          if (!r) continue;
          expect(r.choices).toContain(r.correctText);
          expect(r.wordWithBlank.replace("__", r.correctText)).toBe(word.wordInLOP.replace(/[.#]/g, ""));
        }
      }
    }
  });
});

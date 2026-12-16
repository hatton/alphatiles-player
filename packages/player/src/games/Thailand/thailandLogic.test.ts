import { describe, expect, it } from "vitest";
import { chooseWord, type LanguageModel } from "../../model";
import { loadLanguage, sequence } from "../../test/languageAssets";
import {
  choiceText,
  firstAudibleTile,
  firstSyllableText,
  isCorrectChoice,
  isSupportedLevel,
  makeThailandRound,
  parseThailandLevel,
  returnFourSyllableChoices,
  returnFourTileChoices,
  returnFourWordChoices,
  returnFourWords,
  type RecentRefs,
  type ThailandRound,
} from "./thailandLogic";

const eng = loadLanguage("engEnglish4");
const tpx = loadLanguage("tpxTeocuitlapa");

function thailandLevels(lang: LanguageModel) {
  return [...new Set(lang.games.filter((g) => g.country === "Thailand").map((g) => Number(g.level)))];
}

function play(lang: LanguageModel, challengeLevel: number, rounds: number) {
  const level = parseThailandLevel(challengeLevel)!;
  const lastWords: string[] = [];
  const recent: RecentRefs = [];
  const result: ThailandRound[] = [];
  for (let i = 0; i < rounds; i++) {
    result.push(makeThailandRound(lang, level, () => chooseWord(lang, 1, lastWords), recent)!);
  }
  return result;
}

const correctIndexes = (lang: LanguageModel, round: ThailandRound) =>
  round.choices.map((_, i) => i).filter((i) => isCorrectChoice(lang, round, i));

describe("parseThailandLevel", () => {
  it("reads distractor level, reference type and choice type from the three digits", () => {
    expect(parseThailandLevel(235)).toEqual({ distractorLevel: 2, refType: "TILE_AUDIO", choiceType: "WORD_IMAGE" });
    expect(parseThailandLevel(177)).toEqual({ distractorLevel: 1, refType: "SYLLABLE_TEXT", choiceType: "SYLLABLE_TEXT" });
    expect(parseThailandLevel(1)).toBeUndefined();
    expect(parseThailandLevel(190)).toBeUndefined();
  });

  it("rejects combinations the Android game cannot fill", () => {
    expect(isSupportedLevel(parseThailandLevel(113)!)).toBe(false);
    expect(isSupportedLevel(parseThailandLevel(147)!)).toBe(false);
    expect(isSupportedLevel(parseThailandLevel(171)!)).toBe(false);
  });
});

describe("every Thailand door in the sample packs", () => {
  for (const [name, lang] of [["engEnglish4", eng], ["tpxTeocuitlapa", tpx]] as const) {
    for (const challengeLevel of thailandLevels(lang)) {
      it(`${name} ${challengeLevel}: four choices, and at least one matches the reference`, () => {
        for (const round of play(lang, challengeLevel, 25)) {
          expect(round.choices).toHaveLength(4);
          expect(correctIndexes(lang, round).length).toBeGreaterThanOrEqual(1);
          expect(correctIndexes(lang, round).length).toBeLessThan(4);
        }
      });
    }
  }
});

describe("reference choice", () => {
  it("does not repeat a reference tile of the last three rounds", () => {
    const rounds = play(eng, 211, 40).map((r) => r.refTile!.text);
    for (let i = 3; i < rounds.length; i++) {
      expect(rounds.slice(i - 3, i)).not.toContain(rounds[i]);
    }
  });

  it("at level 1 with a lower-case or audio tile reference uses only vowels, as the Android game does", () => {
    for (const round of play(eng, 111, 30)) expect(round.refTileType).toBe("V");
  });

  it("with a word reference uses the word's first audible tile", () => {
    for (const round of play(eng, 141, 20)) {
      expect(round.refTile).toEqual(firstAudibleTile(eng, round.refWord!));
    }
  });

  it("with a syllable reference and word choices uses the reference word's first syllable", () => {
    for (const round of play(tpx, 175, 20)) {
      expect(round.refString).toBe(firstSyllableText(tpx, round.refWord!));
    }
  });
});

describe("returnFourTileChoices", () => {
  const c = eng.tilesNoSAD.find((t) => t.text === "c")!;

  it("at level 1 picks tiles that do not start with the reference's first letter", () => {
    for (let n = 0; n < 30; n++) {
      const tiles = returnFourTileChoices(eng, c, 1, "C");
      expect(tiles.filter((t) => t.text.startsWith("c"))).toEqual([c]);
      expect(new Set(tiles.map((t) => t.text)).size).toBe(4);
      for (const t of tiles) expect(["C", "PC", "V"]).toContain(t.typeOfThisTileInstance);
    }
  });

  it("at level 2 keeps the distractors and replaces a shorter tile with the same first letter", () => {
    const ch = eng.tilesNoSAD.find((t) => t.text === "ch")!;
    for (let n = 0; n < 30; n++) {
      const texts = returnFourTileChoices(eng, ch, 2, "C").map((t) => t.text);
      expect(texts).toContain("ch");
      expect(texts).toContain("ck");
      expect(texts).toContain("s");
      expect(texts).not.toContain("c");
    }
  });
});

describe("returnFourWords", () => {
  const word = eng.wordByLWC.get("cat") ?? eng.words.find((w) => w.wordInLOP.startsWith("c") && !w.wordInLOP.startsWith("ch"))!;
  const refTile = firstAudibleTile(eng, word)!;
  const firstTile = (lop: string) => {
    const w = eng.wordByLOP.get(lop)!;
    return firstAudibleTile(eng, w)!.text;
  };

  it("at level 1 adds words that start with neither the tile, its distractors, nor a longer tile with its letter", () => {
    for (let n = 0; n < 20; n++) {
      const words = returnFourWords(eng, word, refTile, 1, "TILE_LOWER");
      expect(words).toHaveLength(4);
      for (const w of words.filter((w) => w !== word)) {
        const first = firstTile(w.wordInLOP);
        expect([refTile.text, ...refTile.distractors]).not.toContain(first);
        expect(first.startsWith("c")).toBe(false);
      }
    }
  });

  it("at level 2 adds words that start with a distractor of the tile", () => {
    for (let n = 0; n < 20; n++) {
      const others = returnFourWords(eng, word, refTile, 2, "WORD_IMAGE").filter((w) => w !== word);
      for (const w of others) expect(refTile.distractors).toContain(firstTile(w.wordInLOP));
    }
  });

  it("at level 3 adds other words that start with the same tile", () => {
    for (let n = 0; n < 20; n++) {
      const others = returnFourWords(eng, word, refTile, 3, "WORD_IMAGE").filter((w) => w !== word);
      for (const w of others) expect(firstTile(w.wordInLOP)).toBe(refTile.text);
    }
  });
});

describe("syllable choices", () => {
  const ref = tpx.syllables.find((s) => s.distractors.every((d) => tpx.syllableMap.has(d)))!;

  it("at level 2 offers the syllable and its three distractors", () => {
    const texts = returnFourSyllableChoices(tpx, ref.text, 2).map((s) => s.text);
    expect(texts.sort()).toEqual([ref.text, ...ref.distractors.slice(0, 3)].sort());
  });

  it("at level 1 offers no distractor of the syllable", () => {
    for (let n = 0; n < 20; n++) {
      const texts = returnFourSyllableChoices(tpx, ref.text, 1).map((s) => s.text);
      expect(texts.filter((t) => t === ref.text)).toHaveLength(1);
      for (const d of ref.distractors) expect(texts).not.toContain(d);
    }
  });

  it("offers one word that starts with the syllable and three that do not", () => {
    const syllable = firstSyllableText(tpx, tpx.words[0])!;
    for (const level of [1, 2]) {
      const words = returnFourWordChoices(tpx, syllable, level);
      expect(words).toHaveLength(4);
      expect(words.filter((w) => firstSyllableText(tpx, w) === syllable)).toHaveLength(1);
    }
  });
});

describe("isCorrectChoice", () => {
  it("accepts the tile choice that equals the reference and refuses the others", () => {
    const [round] = play(eng, 211, 1);
    for (let i = 0; i < 4; i++) {
      expect(isCorrectChoice(eng, round, i)).toBe(round.choices[i].kind === "tile" && (round.choices[i] as { tile: { text: string } }).tile.text === round.refTile!.text);
    }
  });

  it("compares upper-case tile choices with the reference tile's upper case", () => {
    for (const round of play(eng, 122, 10)) {
      const correct = correctIndexes(eng, round);
      for (const i of correct) expect(choiceText(round, round.choices[i])).toBe(round.refTile!.upper);
    }
  });

  it("accepts the word whose picture is the reference word's", () => {
    for (const round of play(eng, 355, 10)) {
      const correct = correctIndexes(eng, round);
      expect(correct.map((i) => (round.choices[i] as { word: { wordInLOP: string } }).word.wordInLOP)).toContain(round.refWord!.wordInLOP);
    }
  });

  it("uses the random source to place the choices", () => {
    const level = parseThailandLevel(255)!;
    const word = eng.words[10];
    const a = makeThailandRound(eng, level, () => word, [], sequence(0.1, 0.7, 0.3, 0.9))!;
    const b = makeThailandRound(eng, level, () => word, [], sequence(0.1, 0.7, 0.3, 0.9))!;
    expect(a.choices).toEqual(b.choices);
  });
});

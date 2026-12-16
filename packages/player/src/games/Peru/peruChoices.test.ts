import { describe, expect, it } from "vitest";
import { parseWordIntoTiles } from "../../model";
import { loadLanguage, sequence } from "../../test/languageAssets";
import { makePeruRound } from "./peruChoices";

const eng = loadLanguage("engEnglish4");
const tpx = loadLanguage("tpxTeocuitlapa");

function roundFor(lang: typeof eng, lwc: string, level: number, random?: () => number) {
  const word = lang.wordByLWC.get(lwc)!;
  return makePeruRound(lang, word, parseWordIntoTiles(lang, word.wordInLOP, word), level, random);
}

describe("makePeruRound", () => {
  it("puts the word at the chosen place and three other spellings elsewhere", () => {
    for (const level of [1, 2, 3]) {
      for (let n = 0; n < 30; n++) {
        const r = roundFor(eng, "sheep", level);
        expect(r.choices).toHaveLength(4);
        expect(r.choices[r.correctIndex]).toBe("sheep");
        expect(r.choices.filter((c) => c === "sheep")).toHaveLength(1);
      }
    }
  });

  it("at level 1 replaces the first tile with each of its distractors", () => {
    // sh's distractors in aa_gametiles.txt
    const sh = eng.tileMap.get("sh")!;
    const r = roundFor(eng, "sheep", 1);
    const wrong = r.choices.filter((_, i) => i !== r.correctIndex);
    expect(wrong.sort()).toEqual(sh.distractors.map((d) => d + "eep").sort());
  });

  it("at level 2 replaces a tile other than the last with a tile of the same kind", () => {
    for (let n = 0; n < 30; n++) {
      const r = roundFor(eng, "cart", 2);
      const wrong = r.choices.filter((_, i) => i !== r.correctIndex);
      expect(new Set(wrong).size).toBe(3);
      for (const w of wrong) {
        expect(w.endsWith("t")).toBe(true);
        const sameVowel = w.startsWith("c") && eng.VOWELS.some((v) => w === "c" + v.text + "t");
        const sameConsonant = w.endsWith("art") && eng.CONSONANTS.some((c) => w === c.text + "art");
        expect(sameVowel || sameConsonant).toBe(true);
      }
    }
  });

  it("at level 3 replaces a tile other than the last with one of its distractors", () => {
    const word = tpx.wordByLWC.get("padre")!;
    const tiles = parseWordIntoTiles(tpx, word.wordInLOP, word);
    for (let n = 0; n < 30; n++) {
      const r = makePeruRound(tpx, word, tiles, 3);
      const wrong = r.choices.filter((_, i) => i !== r.correctIndex);
      expect(new Set(wrong).size).toBe(3);
      for (const w of wrong) {
        const options = [0, 1].flatMap((i) =>
          tiles[i].distractors.map((d) => tiles.map((t, j) => (j === i ? d : t.text)).join("")),
        );
        expect(options).toContain(w);
      }
    }
  });

  it("uses the random source for the place of the right answer", () => {
    expect(roundFor(eng, "sheep", 1, sequence(0.99, 0.1, 0.5)).correctIndex).toBe(3);
    expect(roundFor(eng, "sheep", 1, sequence(0.0, 0.1, 0.5)).correctIndex).toBe(0);
  });
});

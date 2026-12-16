import { describe, expect, it } from "vitest";
import { parseWordIntoSyllables, parseWordIntoTiles, standardizedWordText } from "../../model";
import { loadLanguage, sequence } from "../../test/languageAssets";
import { buildKeys, evaluateAttempt, keyboardPage, typedText, type ColombiaKey } from "./colombiaLogic";

const eng = loadLanguage("engEnglish4");
const tpx = loadLanguage("tpxTeocuitlapa");
type Lang = typeof eng;

function setup(lang: Lang, lwc: string) {
  const word = lang.wordByLWC.get(lwc)!;
  return { word, tiles: parseWordIntoTiles(lang, word.wordInLOP, word), syllables: parseWordIntoSyllables(lang, word) };
}
const sorted = (texts: string[]) => [...texts].sort();

/** The keys that type `text`, longest key first at each step; undefined where no key fits. */
function spellOnKeyboard(text: string, keys: ColombiaKey[]): (ColombiaKey | undefined)[] {
  const byLength = [...keys].sort((a, b) => b.text.length - a.text.length);
  const result: (ColombiaKey | undefined)[] = [];
  for (let i = 0; i < text.length; ) {
    const key = byLength.find((k) => k.text && text.startsWith(k.text, i));
    result.push(key);
    if (!key) break;
    i += key.text.length;
  }
  return result;
}

/** Types the word with the given keys, choosing for each step the key that keeps the attempt on track. */
function typeWord(lang: Lang, lwc: string, syllableGame: "T" | "S", level: number) {
  const { word, tiles, syllables } = setup(lang, lwc);
  const keys = buildKeys(lang, syllableGame, level, tiles, syllables);
  const correct = standardizedWordText(lang, word);
  const pieces = syllableGame === "S" ? syllables.map((s) => s.text) : tiles.map((t) => t.text);
  const typed: ColombiaKey[] = [];
  const statuses: string[] = [];
  const wanted = level === 3 && syllableGame === "T" ? spellOnKeyboard(correct, keys) : pieces.map((p) => keys.find((k) => k.text === p && !typed.includes(k)) ?? keys.find((k) => k.text === p));
  for (const key of wanted) {
    if (!key) break;
    typed.push(key);
    statuses.push(
      evaluateAttempt({
        attempt: typedText(lang, word, typed),
        correct,
        typed: typed.map((k) => k.text),
        correctPieces: pieces,
        checkPieces: syllableGame === "S" || level !== 3,
      }),
    );
  }
  return statuses;
}

describe("buildKeys", () => {
  it("at tile level 1 offers exactly the word's tiles, colored in a cycle of five", () => {
    const { tiles, syllables } = setup(eng, "sheep");
    const keys = buildKeys(eng, "T", 1, tiles, syllables);
    expect(sorted(keys.map((k) => k.text))).toEqual(sorted(tiles.map((t) => t.text)));
    keys.forEach((k, i) => expect(k.color).toBe(eng.colors[i % 5]));
    expect(keys.every((k) => k.tile)).toBe(true);
  });

  it("at tile level 2 adds one distractor of each tile", () => {
    const { tiles, syllables } = setup(eng, "sheep");
    for (let n = 0; n < 20; n++) {
      const keys = buildKeys(eng, "T", 2, tiles, syllables).map((k) => k.text);
      expect(keys).toHaveLength(tiles.length * 2);
      const rest = [...keys];
      for (const t of tiles) rest.splice(rest.indexOf(t.text), 1);
      const allDistractors = tiles.flatMap((t) => t.distractors);
      for (const d of rest) expect(allDistractors).toContain(d);
    }
  });

  it("at tile level 3 offers the whole keyboard in order, in the keyboard's colors", () => {
    const { tiles, syllables } = setup(tpx, "padre");
    const keys = buildKeys(tpx, "T", 3, tiles, syllables);
    expect(keys.map((k) => k.text)).toEqual(tpx.keys.map((k) => k.text));
    keys.forEach((k, i) => expect(k.color).toBe(tpx.colors[Number(tpx.keys[i].color)]));
    expect(keys.some((k) => k.tile)).toBe(false);
  });

  it("at syllable level 1 offers the word's syllables", () => {
    const { tiles, syllables } = setup(tpx, "padre");
    const keys = buildKeys(tpx, "S", 1, tiles, syllables);
    expect(sorted(keys.map((k) => k.text))).toEqual(sorted(syllables.map((s) => s.text)));
  });

  it("at syllable level 2 adds one distractor of each syllable", () => {
    const { tiles, syllables } = setup(tpx, "padre");
    const keys = buildKeys(tpx, "S", 2, tiles, syllables, sequence(0.1, 0.5, 0.9)).map((k) => k.text);
    expect(keys).toHaveLength(syllables.length * 2);
    const rest = [...keys];
    for (const s of syllables) rest.splice(rest.indexOf(s.text), 1);
    for (const d of rest) expect(syllables.flatMap((s) => s.distractors)).toContain(d);
  });

  it("at syllable level 3 fills 18 keys from the syllables and distractors of the keys before", () => {
    const { tiles, syllables } = setup(tpx, "padre");
    for (let n = 0; n < 20; n++) {
      const keys = buildKeys(tpx, "S", 3, tiles, syllables).map((k) => k.text);
      expect(keys).toHaveLength(18);
      for (const s of syllables) expect(keys).toContain(s.text);
      for (const k of keys) expect(tpx.syllableMap.has(k)).toBe(true);
    }
  });
});

describe("keyboardPage", () => {
  const keys = (n: number) => Array.from({ length: n }, (_, i) => i);

  it("shows every key on one screen when they fit", () => {
    expect(keyboardPage(keys(35), 35, 0)).toEqual({ keys: keys(35), firstIndex: 0, pageCount: 1, hasArrows: false });
  });

  it("shows 33 keys and two arrows per screen when there are more than 35", () => {
    const first = keyboardPage(keys(70), 35, 0);
    expect(first).toMatchObject({ firstIndex: 0, pageCount: 3, hasArrows: true });
    expect(first.keys).toHaveLength(33);
    const last = keyboardPage(keys(70), 35, 2);
    expect(last.keys).toEqual([66, 67, 68, 69]);
    expect(keyboardPage(keys(70), 35, 9).firstIndex).toBe(66);
    expect(keyboardPage(keys(70), 35, -1).firstIndex).toBe(0);
  });
});

describe("evaluateAttempt", () => {
  const sheep = setup(eng, "sheep");
  const correct = standardizedWordText(eng, sheep.word);
  const pieces = sheep.tiles.map((t) => t.text);
  const check = (typed: string[], checkPieces = true) =>
    evaluateAttempt({ attempt: typed.join(""), correct, typed, correctPieces: pieces, checkPieces });

  it("is on track while the typed keys start the word", () => {
    expect(check([])).toBe("onTrack");
    expect(check(pieces.slice(0, 1))).toBe("onTrack");
  });

  it("is complete when the typed text is the word", () => {
    expect(check(pieces)).toBe("complete");
  });

  it("is wrong when the typed text does not start the word", () => {
    expect(check(["z"])).toBe("wrong");
    expect(check([...pieces, "s"])).toBe("wrong");
  });

  it("flags the right text typed with keys other than the word's tiles, except on the full keyboard", () => {
    expect(pieces[0]).toBe("sh");
    expect(check(["s", "h"])).toBe("rightTextWrongKeys");
    expect(check(["s", "h"], false)).toBe("onTrack");
  });
});

describe("typing a word", () => {
  const cases: [Lang, string, "T" | "S", number][] = [
    [eng, "sheep", "T", 1],
    [eng, "sheep", "T", 2],
    [eng, "sheep", "T", 3],
    [tpx, "padre", "T", 1],
    [tpx, "padre", "T", 2],
    [tpx, "padre", "T", 3],
    [tpx, "padre", "S", 1],
    [tpx, "padre", "S", 2],
    [tpx, "padre", "S", 3],
  ];
  it.each(cases)("%#: stays on track and ends complete", (lang, lwc, s, level) => {
    const statuses = typeWord(lang, lwc, s, level);
    expect(statuses.at(-1)).toBe("complete");
    expect(statuses.slice(0, -1).every((st) => st === "onTrack")).toBe(true);
  });

  it("can type every tpx word on the full keyboard", () => {
    const keys = buildKeys(tpx, "T", 3, [], []);
    const missing = tpx.words.filter((w) => spellOnKeyboard(standardizedWordText(tpx, w), keys).includes(undefined));
    expect(missing.map((w) => w.wordInLWC)).toEqual([]);
  });
});

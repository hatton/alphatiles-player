import { parseWordIntoSyllables, parseWordIntoTiles, randomInt, shuffle, type LanguageModel, type Random, type Syllable, type Tile, type Word } from "../../model";

export interface GeorgiaRound {
  word: Word;
  /** The text of the tile (or syllable) that the word starts with. */
  correct: string;
  /** Distinct texts, one of which is `correct`. */
  choices: string[];
}

const TRIES = 500;

/** Levels 1-3 show 6, 12 and 18 choices, and so does each later group of three levels. */
export const choiceCount = (challengeLevel: number): number => [6, 12, 18][(challengeLevel - 1) % 3] ?? 6;

/** Levels 4-6 and 10-12 offer choices that look like the right one; the others offer random ones. */
export const hasSimilarChoices = (challengeLevel: number): boolean => Math.floor((challengeLevel - 1) / 3) % 2 === 1;

/**
 * Georgia.setWord: the tile that the player must find. Levels 1-6 ask for the first tile as
 * written. Levels 7-12 ask for the first sound: the first tile that is not a leading vowel or,
 * when that is a placeholder consonant, the vowel that goes with it.
 */
export function initialTile(tiles: Tile[], challengeLevel: number): Tile | undefined {
  if (challengeLevel <= 6) return tiles[0];
  const t = tiles.findIndex((tile) => tile.typeOfThisTileInstance !== "LV");
  if (t === -1) return undefined;
  if (tiles[t].typeOfThisTileInstance !== "PC") return tiles[t];
  return t > 0 ? tiles[t - 1] : tiles[t + 1];
}

/**
 * The order in which the app shows a set of look-alike choices: that of a Java HashSet, whose
 * table has 16 places, or 32 for more than 12 entries. Texts in the same place stay as they were.
 */
export function inHashSetOrder(texts: string[]): string[] {
  const places = texts.length > 12 ? 32 : 16;
  const place = (text: string) => {
    let hash = 0;
    for (let i = 0; i < text.length; i++) hash = (Math.imul(31, hash) + text.charCodeAt(i)) | 0;
    return (hash ^ (hash >>> 16)) & (places - 1);
  };
  return [...texts].sort((a, b) => place(a) - place(b));
}

const last = (s: string) => s.charAt(s.length - 1);

/** The right answer and its distractors, then look-alike tiles, then random tiles, until `count` are found. */
function similarTiles(lang: LanguageModel, correct: Tile, count: number, random: Random): string[] {
  const { text } = correct;
  const found = new Set([text, ...correct.distractors]);
  const addWhere = (fits: (option: string) => boolean) => {
    for (let i = 0; found.size < count && i < lang.CorV.length; i++) {
      const option = lang.CorV[randomInt(lang.CorV.length, random)].text;
      if (fits(option)) found.add(option);
    }
  };
  addWhere((option) => option.length >= 2 && text.length >= 2 && option.slice(0, 2) === text.slice(0, 2));
  addWhere((option) => option.charAt(0) === text.charAt(0) || last(option) === last(text));
  for (const t of shuffle(lang.CorV, random)) if (found.size < count) found.add(t.text);
  return [...found];
}

/** As similarTiles; a syllable looks alike by its first letter or, when either is one letter long, its last. */
function similarSyllables(lang: LanguageModel, correct: Syllable, count: number, random: Random): string[] {
  const { text } = correct;
  const found = new Set([text, ...correct.distractors]);
  const pool = shuffle(lang.syllables, random).map((s) => s.text);
  for (const option of pool) {
    if (found.size >= count) break;
    const oneLetter = option.length < 2 || text.length < 2;
    if (option.charAt(0) === text.charAt(0) || (oneLetter && last(option) === last(text))) found.add(option);
  }
  for (const option of pool) if (found.size < count) found.add(option);
  return [...found];
}

/** `count` random texts of `pool`; when the right answer is not among them it replaces one. */
function randomChoices(pool: string[], correct: string, count: number, random: Random): string[] {
  const choices = shuffle([...new Set(pool)], random).slice(0, count);
  if (!choices.includes(correct)) choices[randomInt(choices.length, random)] = correct;
  return choices;
}

/** Georgia.playAgain: a word and the choices for its first tile or syllable. Undefined when no word will do. */
export function makeGeorgiaRound(
  lang: LanguageModel,
  chooseWord: () => Word,
  challengeLevel: number,
  syllableGame: "T" | "S",
  random: Random = Math.random,
): GeorgiaRound | undefined {
  const count = choiceCount(challengeLevel);
  const similar = hasSimilarChoices(challengeLevel);
  for (let i = 0; i < TRIES; i++) {
    const word = chooseWord();
    if (syllableGame === "S") {
      const correct = parseWordIntoSyllables(lang, word)[0];
      if (!correct) continue;
      const choices = similar
        ? inHashSetOrder(similarSyllables(lang, correct, count, random))
        : randomChoices(lang.SYLLABLES, correct.text, count, random);
      return { word, correct: correct.text, choices };
    }
    const correct = initialTile(parseWordIntoTiles(lang, word.wordInLOP, word), challengeLevel);
    const playable = correct && lang.CorV.some((t) => t.text === correct.text && t.typeOfThisTileInstance === correct.typeOfThisTileInstance);
    if (!playable) continue;
    const choices = similar
      ? inHashSetOrder(similarTiles(lang, correct, count, random))
      : randomChoices(lang.CorV.map((t) => t.text), correct.text, count, random);
    return { word, correct: correct.text, choices };
  }
  return undefined;
}

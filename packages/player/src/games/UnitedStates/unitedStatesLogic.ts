import { combineTilesToMakeWord, parseWordIntoSyllables, parseWordIntoTiles, randomInt, type LanguageModel, type Random, type Tile, type Word } from "../../model";

/** One of the two buttons of a pair. `tile` is set when choosing it puts a tile in the word. */
export interface Piece {
  text: string;
  tile?: Tile;
  correct: boolean;
}

/** The upper and the lower button of one place in the word. */
export type Pair = [Piece, Piece];

export interface UnitedStatesRound {
  word: Word;
  pairs: Pair[];
}

/** The index of the chosen button of each pair, or undefined while neither is chosen. */
export type Selections = (0 | 1 | undefined)[];

/** Shown in the word for a pair that has no choice yet. */
export const BLANK = "__";
const TRIES = 500;

/** The longest word, in tiles, that the level's buttons have room for. */
export const maxTiles = (challengeLevel: number): number => (challengeLevel === 2 ? 7 : challengeLevel === 3 ? 9 : 5);

/** Each piece of the word beside one of its three distractors, at random above or below it. */
function makePairs(lang: LanguageModel, pieces: { text: string; distractors: string[]; tile?: Tile }[], random: Random): Pair[] {
  return pieces.map((p) => {
    const correctIsBelow = randomInt(2, random) === 1;
    const text = p.distractors[randomInt(3, random)];
    const right: Piece = { text: p.text, tile: p.tile, correct: true };
    const wrong: Piece = { text, tile: p.tile && { ...(lang.tileMap.get(text) ?? p.tile), text }, correct: false };
    return correctIsBelow ? [wrong, right] : [right, wrong];
  });
}

/** UnitedStates.playAgain: a word that fits the level, with a pair of buttons for each tile or syllable. */
export function makeUnitedStatesRound(
  lang: LanguageModel,
  chooseWord: () => Word,
  challengeLevel: number,
  syllableGame: "T" | "S",
  random: Random = Math.random,
): UnitedStatesRound | undefined {
  for (let i = 0; i < TRIES; i++) {
    const word = chooseWord();
    const tiles = parseWordIntoTiles(lang, word.wordInLOP, word);
    if (tiles.length === 0 || tiles.length > maxTiles(challengeLevel)) continue;
    const pieces = syllableGame === "S" ? parseWordIntoSyllables(lang, word) : tiles.map((tile) => ({ text: tile.text, distractors: tile.distractors, tile }));
    const round = { word, pairs: makePairs(lang, pieces, random) };
    // A syllable that is missing from aa_syllables.txt would leave a word that cannot be completed.
    const solution = round.pairs.map((pair) => (pair[0].correct ? 0 : 1));
    if (pieces.length > 0 && isSolved(lang, round, solution)) return round;
  }
  return undefined;
}

/**
 * The word as chosen so far. Tiles are joined with combineTilesToMakeWord, which needs to know
 * which tile was chosen last; syllables are joined as they are.
 */
export function builtWord(lang: LanguageModel, round: UnitedStatesRound, selections: Selections, lastPair = -1): string {
  const pieces = round.pairs.map((pair, i): Piece | undefined => {
    const s = selections[i];
    return s === undefined ? undefined : pair[s];
  });
  if (pieces.every((p) => !p) || !round.pairs[0][0].tile) return pieces.map((p) => p?.text ?? BLANK).join("");
  const blank: Tile = { ...round.pairs[0][0].tile, text: BLANK, tileType: "", typeOfThisTileInstance: "" };
  return combineTilesToMakeWord(lang, pieces.map((p) => p?.tile ?? blank), round.word, lastPair);
}

/** True when the chosen pieces spell the word as the game shows it. */
export function isSolved(lang: LanguageModel, round: UnitedStatesRound, selections: Selections, lastPair = -1): boolean {
  const { word } = round;
  return builtWord(lang, round, selections, lastPair) === combineTilesToMakeWord(lang, parseWordIntoTiles(lang, word.wordInLOP, word), word);
}

import { combineTilesToMakeWord, randomInt, shuffle, standardizedWordText, type LanguageModel, type Random, type Tile, type Word } from "../../model";

export interface PeruRound {
  /** Four spellings; choices[correctIndex] is the word as the game shows it. */
  choices: string[];
  correctIndex: number;
}

const TRIES = 100;
const hasBadSequence = (s: string) => s.includes("للہ");
const sameTile = (a: Tile, b: Tile) => a.text === b.text && a.typeOfThisTileInstance === b.typeOfThisTileInstance;

/** Replaces the tile at `index` and joins the tiles again. */
function respell(lang: LanguageModel, tiles: Tile[], word: Word, index: number, replacement: Tile | undefined): string | undefined {
  if (!replacement) return undefined;
  const copy = [...tiles];
  copy[index] = replacement;
  return combineTilesToMakeWord(lang, copy, word, index);
}

/**
 * Peru.playAgain: the word's spelling and three misspellings, each with one tile replaced.
 * Level 1 replaces the first tile with each of its distractors. Level 2 replaces a random tile
 * (never the last) with a random tile of the same kind (vowel, consonant, tone, AD). Level 3
 * replaces a random tile (never the last) with one of that tile's distractors.
 */
export function makePeruRound(lang: LanguageModel, word: Word, tiles: Tile[], challengeLevel: number, random: Random = Math.random): PeruRound {
  const correct = standardizedWordText(lang, word);
  const correctIndex = randomInt(4, random);
  const choices: string[] = [];
  const distractors = shuffle(tiles[0].distractors, random);
  const sameKindLists = [lang.VOWELS, lang.CONSONANTS, lang.TONES, lang.ADs];

  const level1 = (lap: number) => {
    const t = lang.tileMap.get(distractors[lap]);
    return respell(lang, tiles, word, 0, t && { ...t, typeOfThisTileInstance: tiles[0].typeOfThisTileInstance });
  };
  const level2 = () => {
    const index = randomInt(tiles.length - 1, random);
    const list = sameKindLists.find((l) => l.some((t) => sameTile(t, tiles[index])));
    return list && respell(lang, tiles, word, index, list[randomInt(list.length, random)]);
  };
  const level3 = () => {
    const index = randomInt(tiles.length - 1, random);
    const t = lang.tileMap.get(tiles[index].distractors[randomInt(3, random)]);
    return respell(lang, tiles, word, index, t && { ...t, typeOfThisTileInstance: tiles[index].typeOfThisTileInstance });
  };
  const acceptable = (s: string | undefined): s is string =>
    s !== undefined && !hasBadSequence(s) && (challengeLevel === 1 || (s !== correct && !choices.includes(s)));

  let lap = 0;
  for (let i = 0; i < 4; i++) {
    if (i === correctIndex) {
      choices.push(correct);
      continue;
    }
    let choice: string | undefined;
    for (let attempt = 0; attempt < TRIES && !acceptable(choice); attempt++) {
      choice = challengeLevel === 1 ? level1(lap) : challengeLevel === 2 ? level2() : level3();
    }
    for (let attempt = 0; attempt < TRIES && !acceptable(choice); attempt++) choice = level3();
    choices.push(choice ?? correct);
    lap++;
  }
  return { choices, correctIndex };
}

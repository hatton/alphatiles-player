import { findSetting } from "./buildLanguageModel";
import { randomInt, type Random } from "./chooseWord";
import { isComplexScript, parseWordIntoTiles } from "./parseWord";
import type { LanguageModel, Syllable, Tile, Word } from "./types";

/** SyllableList.parseWordIntoSyllables: splits wordInLOP on "." and looks up each syllable. */
export function parseWordIntoSyllables(lang: LanguageModel, word: Word): Syllable[] {
  return word.wordInLOP
    .replace(/#/g, "")
    .split(".")
    .filter((s) => s !== "")
    .map((s) => lang.syllableMap.get(s))
    .filter((s): s is Syllable => s !== undefined);
}

/** TileList.returnRandomDistractorTile: a copy of one of the tile's three distractors, if it is a tile. */
export function returnRandomDistractorTile(lang: LanguageModel, tile: Tile, random: Random = Math.random): Tile | undefined {
  const found = lang.tileMap.get(tile.distractors[randomInt(3, random)]);
  return found ? { ...found } : undefined;
}

/** WordList.stripInstructionCharacters: removes the syllable breaks "." and tile breaks "#". */
export const stripInstructionCharacters = (wordInLOP: string): string => wordInLOP.replace(/[.#]/g, "");

/**
 * WordList.wordsForActiveTile: the words of the whole word list that start with `tile` ("initial")
 * or that contain it at any place ("anywhere"). The types must match too when the language
 * differentiates them. In a complex script the first sound of a word is its first tile other than
 * a leading vowel, so no word starts with a leading vowel.
 */
export function wordsWithTile(lang: LanguageModel, tile: Tile, where: "initial" | "anywhere"): Word[] {
  const complex = isComplexScript(lang.scriptType);
  if (complex && where === "initial" && tile.typeOfThisTileInstance === "LV") return [];
  const matches = (t: Tile | undefined) =>
    t !== undefined && t.text === tile.text && (!lang.differentiatesTileTypes || t.typeOfThisTileInstance === tile.typeOfThisTileInstance);
  return lang.words.filter((word) => {
    const tiles = parseWordIntoTiles(lang, word.wordInLOP, word);
    if (where === "anywhere") return tiles.some(matches);
    return matches(complex ? tiles.find((t) => t.typeOfThisTileInstance !== "LV") : tiles[0]);
  });
}

export interface ExampleWords {
  words: Word[];
  /** False when the words only contain the tile somewhere after their first sound. */
  initial: boolean;
}

/**
 * The words that show `tile` in use, as the "Game 001 Scan Setting" of aa_settings.txt asks:
 * 1 takes words that start with the tile; 2 takes those or, when there are none, words that
 * contain it; 3 takes every word that contains it.
 */
export function exampleWordsForTile(lang: LanguageModel, tile: Tile): ExampleWords {
  const scanSetting = parseInt(findSetting(lang.settings, "Game 001 Scan Setting"), 10);
  if (scanSetting === 3) return { words: wordsWithTile(lang, tile, "anywhere"), initial: false };
  const words = wordsWithTile(lang, tile, "initial");
  if (words.length > 0 || scanSetting !== 2) return { words, initial: true };
  return { words: wordsWithTile(lang, tile, "anywhere"), initial: false };
}

/** The colors that Sudan, Iraq and Colombia give a tile: one each for C, V and T, and one for the rest. */
export function tileTypeColor(lang: LanguageModel, tile: Tile): string {
  const type = tile.typeOfThisTileInstance;
  return lang.colors[type === "C" ? 1 : type === "V" ? 2 : type === "T" ? 3 : 4];
}

/** Splits `items` into pages of `perPage`; there is always at least one page. */
export function paginate<T>(items: readonly T[], perPage: number): T[][] {
  const pages: T[][] = [];
  for (let i = 0; i < items.length || i === 0; i += perPage) pages.push(items.slice(i, i + perPage));
  return pages;
}

import { randomInt, type Random } from "./chooseWord";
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

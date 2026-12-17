import { exampleWordsForTile, paginate, randomInt, type LanguageModel, type Random, type Tile, type Word } from "../../model";

export const TILES_PER_PAGE = 35;
/** The pause between the tile's sound and the word, and the time that the word then shows. */
export const PAUSE_MS = 500;
export const REVEAL_MS = 2000;

/**
 * Iraq.splitTileListAcrossPages and showCorrectNumTiles: the tiles that have a sound, sorted by
 * text. A multitype tile shows once per type only when the language differentiates the types.
 */
export function chartPages(lang: LanguageModel, stageTiles: Tile[]): Tile[][] {
  const sorted = stageTiles
    .filter((t) => !lang.SAD.includes(t) && !lang.SILENT_PLACEHOLDER_CONSONANTS.includes(t))
    .sort((a, b) => (a.text < b.text ? -1 : a.text > b.text ? 1 : 0));
  const shown = sorted.filter(
    (t, i) => lang.differentiatesTileTypes || !lang.MULTITYPE_TILES.includes(t.text) || sorted.findIndex((s) => s.text === t.text) === i,
  );
  return paginate(shown, TILES_PER_PAGE);
}

/**
 * The word whose picture covers the tile after its sound. Level 2 shows the tile's iconic word
 * when the tile has one; otherwise it is a random word that the language's scan setting allows.
 * Undefined when there is no such word.
 */
export function wordForTile(lang: LanguageModel, tile: Tile, challengeLevel: number, random: Random = Math.random): Word | undefined {
  const iconic = tile.iconicWord.trim().toLowerCase();
  if (challengeLevel === 2 && iconic !== "" && iconic !== "-") {
    return lang.words.find((w) => w.wordInLOP.trim().toLowerCase() === iconic);
  }
  const { words } = exampleWordsForTile(lang, tile);
  return words[randomInt(words.length, random)];
}

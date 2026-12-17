import { paginate, type LanguageModel, type Syllable, type Tile } from "../../model";

export const TILES_PER_PAGE = 63;
export const SYLLABLES_PER_PAGE = 35;

/**
 * Sudan.splitTileListAcrossPages: the tiles that have a sound, in alphabet order. A type of a
 * multitype tile is an entry of its own.
 */
export function tilePages(lang: LanguageModel, stageTiles: Tile[]): Tile[][] {
  const tiles = stageTiles.filter((t) => !lang.SAD.includes(t) && !lang.SILENT_PLACEHOLDER_CONSONANTS.includes(t));
  return paginate(tiles, TILES_PER_PAGE);
}

/** Sudan.splitSyllablesListAcrossPages: every syllable of aa_syllables.txt. */
export const syllablePages = (lang: LanguageModel): Syllable[][] => paginate(lang.syllables, SYLLABLES_PER_PAGE);

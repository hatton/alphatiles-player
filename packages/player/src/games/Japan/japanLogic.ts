import { parseWordIntoTiles, type LanguageModel, type Tile, type Word } from "../../model";

export interface JapanRound {
  word: Word;
  /** The word's tiles, without its space-and-dash tiles. */
  tiles: Tile[];
  /** For each place between two tiles, whether a syllable ends there. */
  breaks: boolean[];
}

const TRIES = 500;

/** The longest word, in tiles: 7 at level 1 and 12 at level 2. */
export const maxTiles = (challengeLevel: number): number => (challengeLevel === 1 ? 7 : 12);

/** Splits a word into tiles and syllables. Undefined when its syllables do not add up to its tiles. */
export function splitWord(lang: LanguageModel, word: Word): JapanRound | undefined {
  const tilesOf = (wordInLOP: string, mixedDefs: string) =>
    parseWordIntoTiles(lang, wordInLOP, { ...word, wordInLOP, mixedDefs }).filter((t) => !lang.SAD.some((s) => s.text === t.text));
  const tiles = tilesOf(word.wordInLOP, word.mixedDefs);
  const breaks = tiles.slice(1).map(() => false);
  let end = 0;
  for (const syllable of word.wordInLOP.split(".")) {
    end += tilesOf(syllable, "-").length;
    if (end > 0 && end < tiles.length) breaks[end - 1] = true;
  }
  return end === tiles.length ? { word, tiles, breaks } : undefined;
}

/** Japan.play: a word of at least two tiles that fits the level. */
export function makeJapanRound(lang: LanguageModel, chooseWord: () => Word, challengeLevel: number): JapanRound | undefined {
  for (let i = 0; i < TRIES; i++) {
    const round = splitWord(lang, chooseWord());
    if (round && round.tiles.length >= 2 && round.tiles.length <= maxTiles(challengeLevel)) return round;
  }
  return undefined;
}

/*
 * In the functions below, `links[i]` is true while the link button between tiles i and i+1 is on
 * screen, which means that the player has not joined those two tiles.
 */

/** Japan.joinTiles: pressing a link button joins the tiles at its sides. */
export const join = (links: boolean[], link: number): boolean[] => links.with(link, false);

/**
 * Japan.separateTiles: pressing a joined tile separates it from the tile before it or, when it is
 * not joined to that one, from the tile after it.
 */
export function separate(links: boolean[], tile: number): boolean[] {
  if (tile > 0 && !links[tile - 1]) return links.with(tile - 1, true);
  if (tile < links.length && !links[tile]) return links.with(tile, true);
  return links;
}

export const isSolved = (links: boolean[], breaks: boolean[]): boolean => links.every((l, i) => l === breaks[i]);

/** For each tile, whether it is in a syllable that is joined just right: all its tiles and no other. */
export function finishedTiles(links: boolean[], breaks: boolean[]): boolean[] {
  const finished: boolean[] = [];
  let start = 0;
  for (let end = 1; end <= breaks.length + 1; end++) {
    const syllableEndsHere = end > breaks.length || breaks[end - 1];
    if (!syllableEndsHere) continue;
    const separateBefore = start === 0 || links[start - 1];
    const separateAfter = end > breaks.length || links[end - 1];
    const joined = links.slice(start, end - 1).every((l) => !l);
    for (let i = start; i < end; i++) finished[i] = separateBefore && separateAfter && joined;
    start = end;
  }
  return finished;
}

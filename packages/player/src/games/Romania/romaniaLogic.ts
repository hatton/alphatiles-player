import {
  exampleWordsForTile,
  findSetting,
  parseWordIntoTiles,
  stripInstructionCharacters,
  type ExampleWords,
  type LanguageModel,
  type Tile,
  type Word,
} from "../../model";

export interface AlphabetStop extends ExampleWords {
  tile: Tile;
}

/**
 * The tiles that Romania's arrows visit, with their example words: the stage's tiles in alphabet
 * order, without those that have no example word. When the language does not differentiate the
 * types of a multitype tile, the tile is visited once.
 */
export function alphabetStops(lang: LanguageModel, stageTiles: Tile[]): AlphabetStop[] {
  const stops: AlphabetStop[] = [];
  for (const tile of stageTiles) {
    if (/^\s$/.test(tile.text)) continue;
    if (!lang.differentiatesTileTypes && lang.MULTITYPE_TILES.includes(tile.text) && stops.some((s) => s.tile.text === tile.text)) continue;
    const examples = exampleWordsForTile(lang, tile);
    if (examples.words.length > 0) stops.push({ tile, ...examples });
  }
  return stops;
}

/** The index `step` places on from `index` in a list that wraps around at both ends. */
export const wrap = (index: number, step: number, length: number) => (index + step + length) % length;

/** TileList.returnPositionInAlphabet, in a cycle of five colors. */
export function stopColor(lang: LanguageModel, tile: Tile): string {
  const position = lang.tiles.findLastIndex((t) => t.text === tile.text || t.upper === tile.text);
  return lang.colors[Math.max(position, 0) % 5];
}

/** True when the word's first tile is `tile`; the game grays the words that only contain it later. */
export function startsWithTile(lang: LanguageModel, stop: AlphabetStop, word: Word): boolean {
  return stop.initial || parseWordIntoTiles(lang, word.wordInLOP, word)[0]?.text === stop.tile.text;
}

export interface Segment {
  text: string;
  highlighted: boolean;
}

/**
 * Romania.boldActiveLetterInWord: the word in pieces, with each occurrence of the tile highlighted
 * if aa_settings.txt asks for that at the place (first in the word, or later) where it occurs.
 */
export function highlightTile(lang: LanguageModel, word: Word, tile: Tile): Segment[] {
  const on = (label: string) => findSetting(lang.settings, label).trim().toLowerCase() === "true";
  const initial = on("Bold Initial Focus Tiles");
  const nonInitial = on("Bold Non-Initial Focus Tiles");
  const text = stripInstructionCharacters(word.wordInLOP);
  const segments: Segment[] = [];
  let index = 0;
  parseWordIntoTiles(lang, word.wordInLOP, word).forEach((t, i) => {
    const piece = text.slice(index, index + t.text.length);
    const highlighted = t.text === tile.text && (i === 0 ? initial : nonInitial);
    const last = segments.at(-1);
    if (last && last.highlighted === highlighted) last.text += piece;
    else segments.push({ text: piece, highlighted });
    index += t.text.length;
  });
  if (index < text.length) segments.push({ text: text.slice(index), highlighted: false });
  return segments;
}

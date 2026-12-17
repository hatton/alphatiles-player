import {
  combineTilesToMakeWord,
  findSetting,
  parseWordIntoTilesPreliminary,
  randomInt,
  standardizedWordText,
  type LanguageModel,
  type Random,
  type Tile,
  type Word,
} from "../../model";

export const SIZE = 7;
export const WORD_COUNT = 7;
const TRIES = 500;
const TRIES_PER_WORD = 100;

export interface Board {
  words: Word[];
  /** For each word, whether it found a place on the board. Only those words are to be found. */
  placed: boolean[];
  /** The 49 tiles, row by row. */
  tiles: Tile[];
}

/**
 * The ways in which a word can run, as [x step, y step, the board edges it must stay clear of].
 * Level 1 uses the first two, level 2 the first five and level 3 all eight. The fifth runs to the
 * right, as Myanmar.java has it, though its edges are those of a word that also runs upward.
 */
const DIRECTIONS: [number, number, string][] = [
  [0, 1, "bottom"],
  [1, 0, "right"],
  [-1, 1, "bottom left"],
  [1, 1, "bottom right"],
  [1, 0, "right top"],
  [-1, 0, "left"],
  [-1, -1, "top left"],
  [0, -1, "top"],
];

const directionCount = (challengeLevel: number) => (challengeLevel === 2 ? 5 : challengeLevel === 3 ? 8 : 2);

/** Myanmar.chooseWords: seven different words of three to seven tiles. */
export function chooseWords(lang: LanguageModel, chooseWord: () => Word): Word[] | undefined {
  const words: Word[] = [];
  for (let i = 0; words.length < WORD_COUNT && i < TRIES; i++) {
    const word = chooseWord();
    const length = parseWordIntoTilesPreliminary(lang, word.wordInLOP, word).length;
    if (length >= 3 && length <= SIZE && !words.some((w) => w.wordInLOP === word.wordInLOP)) words.push(word);
  }
  return words.length === WORD_COUNT ? words : undefined;
}

/** Myanmar.addWordsToBoard and addTilesToRemainingSpaces. Words never share a tile. */
export function makeBoard(lang: LanguageModel, words: Word[], challengeLevel: number, random: Random = Math.random): Board {
  const tiles: (Tile | undefined)[] = Array.from({ length: SIZE * SIZE }, () => undefined);
  const placed = words.map((word) => {
    const wordTiles = parseWordIntoTilesPreliminary(lang, word.wordInLOP, word);
    const n = wordTiles.length;
    for (let i = 0; i < TRIES_PER_WORD; i++) {
      const x = randomInt(SIZE, random);
      const y = randomInt(SIZE, random);
      const [dx, dy, edges] = DIRECTIONS[randomInt(directionCount(challengeLevel), random)];
      if (edges.includes("bottom") && y + n > SIZE) continue;
      if (edges.includes("right") && x + n > SIZE) continue;
      if (edges.includes("top") && y - n < -1) continue;
      if (edges.includes("left") && x - n < -1) continue;
      const cells = wordTiles.map((_, t) => (y + t * dy) * SIZE + x + t * dx);
      if (cells.some((c) => tiles[c])) continue;
      cells.forEach((c, t) => (tiles[c] = wordTiles[t]));
      return true;
    }
    return false;
  });
  const fillers = lang.tilesNoSAD.filter((t) => t.typeOfThisTileInstance !== "V");
  return { words, placed, tiles: tiles.map((t) => t ?? fillers[randomInt(fillers.length, random)]) };
}

/** "Selection Method for Word Search": 1 is to press a word's first and last tile, 2 to press each of its tiles. */
export const selectionMethod = (lang: LanguageModel): 1 | 2 =>
  parseInt(findSetting(lang.settings, "Selection Method for Word Search"), 10) === 1 ? 1 : 2;

const column = (cell: number) => cell % SIZE;
const row = (cell: number) => Math.floor(cell / SIZE);

/** The cells from `from` to `to`, both included, when they are in one row, column or diagonal. */
export function lineBetween(from: number, to: number): number[] | undefined {
  const dx = column(to) - column(from);
  const dy = row(to) - row(from);
  if (from === to || (dx !== 0 && dy !== 0 && Math.abs(dx) !== Math.abs(dy))) return undefined;
  const step = Math.sign(dy) * SIZE + Math.sign(dx);
  return Array.from({ length: Math.max(Math.abs(dx), Math.abs(dy)) + 1 }, (_, i) => from + i * step);
}

/**
 * Myanmar.respondToTileSelection2: the selection after a press. Pressing the last tile takes it
 * back; pressing another selected tile does nothing. A new tile must touch the last one and go on
 * in the line of the first two. Undefined when it does not.
 */
export function pressTile(selection: number[], cell: number): number[] | undefined {
  if (selection.at(-1) === cell) return selection.slice(0, -1);
  if (selection.includes(cell)) return selection;
  if (selection.length === 0) return [cell];
  const line = lineBetween(selection[0], cell);
  return line?.length === selection.length + 1 && selection.every((c, i) => c === line[i]) ? [...selection, cell] : undefined;
}

/**
 * The index of the word that the tiles of `cells` spell, or -1. With `eitherWay`, the cells may
 * also run from the word's end to its start.
 */
export function findWord(lang: LanguageModel, board: Board, found: boolean[], cells: number[], eitherWay: boolean): number {
  const tiles = cells.map((c) => board.tiles[c]);
  return board.words.findIndex((word, w) => {
    if (!board.placed[w] || found[w]) return false;
    const target = standardizedWordText(lang, word);
    const spells = (t: Tile[]) => combineTilesToMakeWord(lang, t, word) === target;
    return spells(tiles) || (eitherWay && spells([...tiles].reverse()));
  });
}

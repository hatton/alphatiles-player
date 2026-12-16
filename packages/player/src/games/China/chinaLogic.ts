import { combineTilesToMakeWord, parseWordIntoTilesPreliminary, randomInt, shuffle, type LanguageModel, type Random, type Tile, type Word } from "../../model";

/** The grid is 16 cells in row-major order; the blank is the empty string. */
export type Board = string[];

export const BLANK = "";

/** China.preprocessWords: words of exactly three tiles and of exactly four tiles. */
export function partitionWordsByTileCount(lang: LanguageModel, words: Word[]): { three: Word[]; four: Word[] } {
  const three: Word[] = [];
  const four: Word[] = [];
  for (const word of words) {
    const count = parseWordIntoTilesPreliminary(lang, word.wordInLOP, word).length;
    if (count === 3) three.push(word);
    else if (count === 4) four.push(word);
  }
  return { three, four };
}

/** China.playAgain: the number of random legal moves that scramble the solved board. */
export function movesForChallengeLevel(challengeLevel: number): number {
  switch (challengeLevel) {
    case 2:
      return 10;
    case 3:
      return 15;
    default:
      return 5;
  }
}

export interface Puzzle {
  /** The three four-tile words (rows 1 to 3) and then the three-tile word (row 4). */
  words: Word[];
  board: Board;
}

/** China.chooseWords: one three-tile word, and three four-tile words that leave the pool (as in Java). */
export function chooseWords(three: Word[], four: Word[], random: Random = Math.random): Word[] | undefined {
  if (three.length === 0 || four.length < 3) return undefined;
  const threeTile = three[randomInt(three.length, random)];
  const fours: Word[] = [];
  for (let i = 0; i < 3; i++) fours.push(four.splice(randomInt(four.length, random), 1)[0]);
  return [...fours, threeTile];
}

export function neighborIndexes(index: number): number[] {
  const result: number[] = [];
  if (index % 4 !== 0) result.push(index - 1);
  if (index % 4 !== 3) result.push(index + 1);
  if (index >= 4) result.push(index - 4);
  if (index < 12) result.push(index + 4);
  return result;
}

/** China.isSlideable: the tile at `index` touches the blank. */
export function isSlideable(board: Board, index: number): boolean {
  return board[index] !== BLANK && neighborIndexes(index).some((n) => board[n] === BLANK);
}

/** Swaps the tile at `index` with the blank when it may move; returns the same board otherwise. */
export function slide(board: Board, index: number): Board {
  if (!isSlideable(board, index)) return board;
  const blank = board.indexOf(BLANK);
  const next = [...board];
  next[blank] = board[index];
  next[index] = BLANK;
  return next;
}

/** China.setUpTiles: the 15 shuffled tile texts and the blank in the last cell, then `moves` random legal moves. */
export function makeBoard(words: Word[], tilesOf: (word: Word) => Tile[], moves: number, random: Random = Math.random): Board | undefined {
  const texts = shuffle(words.flatMap((w) => tilesOf(w)).map((t) => t.text), random);
  if (texts.length !== 15) return undefined;
  let board: Board = [...texts, BLANK];
  let lastTile = 16;
  while (moves > 0) {
    const index = randomInt(16, random);
    if (isSlideable(board, index) && index !== lastTile) {
      board = slide(board, index);
      lastTile = index;
      moves--;
    }
  }
  return board;
}

/**
 * China.checkLineForSolve: whether row `row` (0 to 3) spells its word. The blank is skipped, and in
 * the last row a blank in the middle two cells never counts as solved.
 */
export function isRowSolved(lang: LanguageModel, board: Board, row: number, word: Word): boolean {
  const cells = board.slice(row * 4, row * 4 + 4);
  const tiles: Tile[] = [];
  for (const text of cells) {
    const tile = lang.tileMap.get(text);
    if (text !== BLANK && tile) tiles.push(tile);
  }
  if (row === 3 && (board[13] === BLANK || board[14] === BLANK)) return false;
  const grid = combineTilesToMakeWord(lang, tiles, word, -1);
  return grid === combineTilesToMakeWord(lang, parseWordIntoTilesPreliminary(lang, word.wordInLOP, word), word, -1);
}

export function solvedRows(lang: LanguageModel, board: Board, words: Word[]): boolean[] {
  return words.map((w, row) => isRowSolved(lang, board, row, w));
}

export const allSolved = (rows: boolean[]) => rows.length === 4 && rows.every(Boolean);

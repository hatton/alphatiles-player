import { findSetting, shuffle, stripInstructionCharacters, type LanguageModel, type Random, type Word } from "../../model";

export const CARDS_ON_BOARD = 16;
/** The size of the deck in the Mexican lotería, used when the language sets no "Italy Deck Size". */
const DEFAULT_DECK_SIZE = 54;

/** The rows, the columns and the two diagonals of the 4 by 4 board. */
export const LINES: number[][] = [
  ...[0, 1, 2, 3].map((r) => [0, 1, 2, 3].map((c) => r * 4 + c)),
  ...[0, 1, 2, 3].map((c) => [0, 1, 2, 3].map((r) => r * 4 + c)),
  [0, 5, 10, 15],
  [3, 6, 9, 12],
];

export interface Deal {
  /** The 16 words on the board. */
  board: Word[];
  /** The words in the order in which they are called out; it holds every word of the board. */
  deck: Word[];
}

export function deckSize(lang: LanguageModel): number {
  const setting = parseInt(findSetting(lang.settings, "Italy Deck Size"), 10);
  return Number.isNaN(setting) ? DEFAULT_DECK_SIZE : Math.max(setting, CARDS_ON_BOARD);
}

/** Italy.playAgain: undefined when the stage has fewer words than the deck needs. */
export function deal(stageWords: Word[], size: number, random: Random = Math.random): Deal | undefined {
  if (stageWords.length < size) return undefined;
  const cards = shuffle(stageWords, random).slice(0, size);
  return { board: cards.slice(0, CARDS_ON_BOARD), deck: shuffle(cards, random) };
}

/** True when this card shows the called word and has no bean yet. */
export function isRightCard(board: Word[], beans: boolean[], card: number, called: Word): boolean {
  return !beans[card] && stripInstructionCharacters(board[card].wordInLOP) === stripInstructionCharacters(called.wordInLOP);
}

/** The first line that is full of beans: a lotería. */
export const findLoteria = (beans: boolean[]): number[] | undefined => LINES.find((line) => line.every((i) => beans[i]));

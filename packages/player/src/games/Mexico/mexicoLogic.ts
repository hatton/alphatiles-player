import { shuffle, type Random, type Word } from "../../model";

export type CardKind = "TEXT" | "IMAGE";
export type CardState = "UNSELECTED" | "SELECTED" | "PAIRED";

export interface MemoryCard {
  wordInLWC: string;
  wordInLOP: string;
  kind: CardKind;
  state: CardState;
}

/** Number of cards per challenge level (Mexico.onCreate); any other level has 6. */
export function cardCountForLevel(challengeLevel: number): number {
  switch (challengeLevel) {
    case 2:
      return 8;
    case 3:
      return 12;
    case 4:
      return 16;
    case 5:
      return 20;
    default:
      return 6;
  }
}

/** The cards are shown four to a row. */
export const COLUMNS = 4;

/** Milliseconds that the two cards stay up before being checked. */
export const QUICK_VIEW_MS = 800;

/** Mexico's "View memory cards for _ milliseconds" setting, 0 when it is absent or not a number. */
export function mismatchDelayMs(settings: Map<string, string>): number {
  const n = Number(settings.get("View memory cards for _ milliseconds"));
  return Number.isFinite(n) && n > 0 ? n : 0;
}

/**
 * Mexico.chooseMemoryWords: picks cardCount/2 distinct words with `chooseWord` and makes a text
 * card and an image card of each, then shuffles. Returns undefined when `chooseWord` keeps
 * repeating words (the stage has too few words), after cardCount*1.5 tries.
 */
export function makeMemoryCards(chooseWord: () => Word, cardCount: number, random: Random = Math.random): MemoryCard[] | undefined {
  const pairs = cardCount / 2;
  const chosen: Word[] = [];
  for (let tries = 0; chosen.length < pairs; tries++) {
    if (tries > pairs * 3) return undefined;
    const word = chooseWord();
    if (!chosen.some((w) => w.wordInLWC === word.wordInLWC)) chosen.push(word);
  }
  const cards = chosen.flatMap((w): MemoryCard[] => [
    { wordInLWC: w.wordInLWC, wordInLOP: w.wordInLOP, kind: "TEXT", state: "UNSELECTED" },
    { wordInLWC: w.wordInLWC, wordInLOP: w.wordInLOP, kind: "IMAGE", state: "UNSELECTED" },
  ]);
  return shuffle(cards, random);
}

/** Mexico.respondToCardSelection: a paired card, or the same card again as the first, is ignored. */
export function selectCard(cards: MemoryCard[], index: number): MemoryCard[] {
  const card = cards[index];
  if (!card || card.state !== "UNSELECTED") return cards;
  return cards.map((c, i) => (i === index ? { ...c, state: "SELECTED" } : c));
}

export const selectedIndexes = (cards: MemoryCard[]): number[] =>
  cards.flatMap((c, i) => (c.state === "SELECTED" ? [i] : []));

export interface PairOutcome {
  cards: MemoryCard[];
  matched: boolean;
  /** Indexes of the two cards that were up. */
  indexes: number[];
  /** Index of the first of them: it picks the color of a matched pair. */
  first: number;
  /** True when this match found the last pair. */
  boardDone: boolean;
}

/** Mexico.respondToTwoActiveCards: a pair matches when both cards show the same word. */
export function resolvePair(cards: MemoryCard[]): PairOutcome | undefined {
  const indexes = selectedIndexes(cards);
  if (indexes.length !== 2) return undefined;
  const [a, b] = indexes;
  const matched = cards[a].wordInLWC === cards[b].wordInLWC;
  const next = cards.map((c, i): MemoryCard => (indexes.includes(i) ? { ...c, state: matched ? "PAIRED" : "UNSELECTED" } : c));
  return { cards: next, matched, indexes, first: a, boardDone: matched && next.every((c) => c.state === "PAIRED") };
}

/** Text color of a matched pair: colors[firstIndex % 5]. */
export const pairColor = (colors: string[], firstIndex: number): string => colors[firstIndex % 5] ?? "#000000";

/** Start.wordList.stripInstructionCharacters. */
export const stripInstructionCharacters = (wordInLOP: string): string => wordInLOP.replace(/[.#]/g, "");

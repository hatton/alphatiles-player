import { randomInt, shuffle, stripInstructionCharacters, type Random, type Word } from "../../model";

export const BOX_COUNT = 8;
/** A box is four times as wide as it is high. */
export const BOX_RATIO = 4;

/** A box, as fractions of the screen's width (x, width) and height (y, height). */
export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Ecuador.setBoxes: the area that the boxes must stay in, and their margins and sizes. */
export const MIN_Y = 0.22;
export const MAX_BOTTOM = 0.85;
const MAX_START_X = 0.65;
const MAX_START_Y = 0.75;
const MIN_WIDTH = 0.25;
const MAX_WIDTH = 0.5;
const MARGIN = 0.05;
const TRIES_PER_BOX = 10000;
const TRIES = 50;

const apart = (a: Box, b: Box) =>
  a.x + a.width + MARGIN < b.x || b.x + b.width + MARGIN < a.x || a.y + a.height + MARGIN < b.y || b.y + b.height + MARGIN < a.y;

/**
 * Ecuador.setBoxes: eight boxes of random size at random places, with a margin between any two. It
 * starts over when the boxes placed so far leave no room for the next. `aspect` is the screen's
 * width divided by its height.
 */
export function placeBoxes(aspect: number, random: Random = Math.random): Box[] {
  for (let attempt = 0; attempt < TRIES; attempt++) {
    const boxes: Box[] = [];
    for (let i = 0; boxes.length < BOX_COUNT && i < TRIES_PER_BOX; i++) {
      const width = MIN_WIDTH + random() * (MAX_WIDTH - MIN_WIDTH);
      const box = {
        x: random() * MAX_START_X,
        y: MIN_Y + random() * (MAX_START_Y - MIN_Y),
        width,
        height: (width * aspect) / BOX_RATIO,
      };
      const inside = box.x + box.width <= 1 && box.y + box.height <= MAX_BOTTOM;
      if (inside && boxes.every((b) => apart(box, b))) boxes.push(box);
    }
    if (boxes.length === BOX_COUNT) return boxes;
  }
  return Array.from({ length: BOX_COUNT }, (_, i) => ({ x: i % 2 ? 0.55 : 0.05, y: 0.25 + Math.floor(i / 2) * 0.15, width: 0.4, height: (0.4 * aspect) / BOX_RATIO }));
}

export interface EcuadorRound {
  word: Word;
  /** The word that the player must find, as it shows in its box. */
  correct: string;
  choices: string[];
  boxes: Box[];
}

/** Ecuador.setWords: a word of the stage and eight boxes of words, one of which is that word. */
export function makeEcuadorRound(stageWords: Word[], aspect: number, random: Random = Math.random): EcuadorRound | undefined {
  if (stageWords.length <= BOX_COUNT) return undefined;
  const [word, ...others] = shuffle(stageWords, random);
  const correct = stripInstructionCharacters(word.wordInLOP);
  const choices = others.slice(0, BOX_COUNT).map((w) => stripInstructionCharacters(w.wordInLOP));
  choices[randomInt(BOX_COUNT, random)] = correct;
  return { word, correct, choices, boxes: placeBoxes(aspect, random) };
}

import { findSetting, parseWordIntoTiles, type LanguageModel } from "../../model";

const MAX_KEYS = 50;

export interface ChileData {
  /** The words that may be the secret, each as its tiles' texts. */
  words: string[][];
  /** The tiles of those words, in alphabet order. */
  keys: string[];
  keyboardWidth: number;
  guesses: number;
}

/** How a guessed tile compares with the secret: in its place, in another place, or in none. */
export type Mark = "right" | "elsewhere" | "absent";

/**
 * Chile.chilePreProcess: the words whose length in tiles is between the language's "Chile minimum
 * word length" and "Chile maximum word length". The keyboard holds up to 50 tiles; a word that
 * needs another tile once it is full is left out. Each level above 1 allows one guess fewer.
 */
export function prepareChile(lang: LanguageModel, challengeLevel: number): ChileData {
  const setting = (label: string, fallback: number) => {
    const n = parseInt(findSetting(lang.settings, label), 10);
    return Number.isNaN(n) ? fallback : n;
  };
  const min = setting("Chile minimum word length", 3);
  const max = setting("Chile maximum word length", 100);
  const keySet = new Set<string>();
  const words: string[][] = [];
  for (const word of lang.words) {
    const tiles = parseWordIntoTiles(lang, word.wordInLOP, word).map((t) => t.text);
    if (tiles.length === 0 || tiles.length < min || tiles.length > max) continue;
    const fits = tiles.every((t) => {
      if (keySet.size < MAX_KEYS) keySet.add(t);
      return keySet.has(t);
    });
    if (fits) words.push(tiles);
  }
  return {
    words,
    keys: [...new Set(lang.tiles.map((t) => t.text))].filter((t) => keySet.has(t)),
    keyboardWidth: setting("Chile keyboard width", 7),
    guesses: Math.max(1, setting("Chile base guess count", 8) - challengeLevel + 1),
  };
}

/**
 * Chile.completeWord: marks each tile of a guess. A tile of the secret accounts for at most one
 * tile of the guess, the one in its own place first, so a repeated tile is marked "elsewhere"
 * only as many times as the secret still holds it.
 */
export function markGuess(guess: string[], secret: string[]): Mark[] {
  const marks: Mark[] = guess.map((t, i) => (t === secret[i] ? "right" : "absent"));
  secret.forEach((s, i) => {
    if (guess[i] === s) return;
    const x = guess.findIndex((t, j) => t === s && marks[j] === "absent");
    if (x !== -1) marks[x] = "elsewhere";
  });
  return marks;
}

/** What the guesses so far tell about each key: "right" outranks "elsewhere", which outranks "absent". */
export function keyMarks(guesses: string[][], secret: string[]): Map<string, Mark> {
  const rank: Mark[] = ["absent", "elsewhere", "right"];
  const result = new Map<string, Mark>();
  for (const guess of guesses) {
    markGuess(guess, secret).forEach((mark, i) => {
      const old = result.get(guess[i]);
      if (!old || rank.indexOf(mark) > rank.indexOf(old)) result.set(guess[i], mark);
    });
  }
  return result;
}

export type Outcome = "playing" | "won" | "lost";

export function outcome(guesses: string[][], secret: string[], allowed: number): Outcome {
  if (guesses.at(-1)?.every((t, i) => t === secret[i])) return "won";
  return guesses.length >= allowed ? "lost" : "playing";
}

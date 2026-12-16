import { combineTilesToMakeWord, shuffle, type LanguageModel, type Random, type Syllable, type Tile, type Word } from "../../model";

/** One key of Colombia's on-screen keyboard. `tile` is set when typing it adds a tile to the word. */
export interface ColombiaKey {
  text: string;
  /** Background color of the key, as a hex code. */
  color: string;
  tile?: Tile;
}

/** The buttons of one keyboard screen: 35 in the tile layout, 18 in the syllable layout. */
export const TILES_PER_PAGE = 35;
export const SYLLABLES_PER_PAGE = 18;

/** Colombia's colors for the text box that shows the word being typed. */
export const BOX_COLORS = {
  onTrack: "#FFEB3B",
  rightTextWrongKeys: "#F44336",
  wrong: "#A9A9A9",
  complete: "#4CAF50",
} as const;
export type AttemptStatus = keyof typeof BOX_COLORS;

const cycleColor = (lang: LanguageModel, k: number) => lang.colors[k % 5];

/** Start.SyllableList.returnRandomDistractorSyllable, or a SAD tile's distractor for a SAD syllable. */
function distractorPiece(lang: LanguageModel, syllable: Syllable, random: Random): Syllable | undefined {
  const pick = <T,>(items: T[]) => items[Math.floor(random() * 3)];
  if (lang.SAD.some((t) => t.text === syllable.text)) {
    const tile = lang.tileMap.get(syllable.text);
    const text = tile && pick(tile.distractors);
    return text === undefined ? undefined : { ...syllable, text };
  }
  return lang.syllableMap.get(pick(syllable.distractors));
}

function typeColor(lang: LanguageModel, type: string): string {
  const index = type === "C" ? 1 : type === "V" ? 2 : type === "T" ? 3 : 4;
  return lang.colors[index];
}

/**
 * Colombia.loadKeyboard: the keys that the player may type, in screen order.
 * Tile games: level 1 offers the word's tiles; level 2 adds one distractor of each tile; level 3
 * offers the language's whole keyboard (aa_keyboard.txt) in its own colors; level 4 offers every
 * tile, colored by tile type. Syllable games: level 1 offers the word's syllables; level 2 adds one
 * distractor of each; level 3 fills 18 keys, adding a distractor of each key in turn, the new keys
 * included. Levels 1, 2 and the syllable level 3 shuffle their keys and color them in a cycle of
 * five colors.
 */
export function buildKeys(
  lang: LanguageModel,
  syllableGame: "T" | "S",
  challengeLevel: number,
  tiles: Tile[],
  syllables: Syllable[],
  random: Random = Math.random,
): ColombiaKey[] {
  const cycle = (pieces: { text: string; tile?: Tile }[]) =>
    shuffle(pieces, random).map((p, k) => ({ ...p, color: cycleColor(lang, k) }));

  if (syllableGame === "S") {
    const keys: Syllable[] = [...syllables];
    if (challengeLevel === 2) {
      for (const s of syllables) {
        const d = distractorPiece(lang, s, random);
        if (d) keys.push(d);
      }
    } else if (challengeLevel === 3) {
      const wanted = SYLLABLES_PER_PAGE - syllables.length;
      for (let n = 0; n < wanted && n < keys.length; n++) {
        const d = distractorPiece(lang, keys[n], random);
        if (d) keys.push(d);
      }
    }
    return cycle(keys.map((s) => ({ text: s.text })));
  }

  switch (challengeLevel) {
    case 2: {
      const keys = [...tiles];
      for (const t of tiles) {
        const found = lang.tileMap.get(t.distractors[Math.floor(random() * 3)]);
        if (found) keys.push({ ...found });
      }
      return cycle(keys.map((t) => ({ text: t.text, tile: t })));
    }
    case 3:
      return lang.keys.map((k) => ({ text: k.text, color: lang.colors[Number.parseInt(k.color, 10)] ?? lang.colors[0] }));
    case 4: {
      const all = lang.tiles.filter((t, i) => i === lang.tiles.length - 1 || t.text !== lang.tiles[i + 1].text);
      return all.map((t) => ({ text: t.text, tile: t, color: typeColor(lang, t.typeOfThisTileInstance) }));
    }
    default:
      return cycle(tiles.map((t) => ({ text: t.text, tile: t })));
  }
}

export interface KeyboardPage<T> {
  /** The keys on this screen. */
  keys: T[];
  /** Index in the whole key list of this screen's first key. */
  firstIndex: number;
  pageCount: number;
  /** True when the last two buttons are the backward and forward arrows. */
  hasArrows: boolean;
}

/**
 * Colombia.updateKeyboard: when there are more keys than buttons, each screen shows
 * `buttonsPerPage - 2` keys and the last two buttons page backward and forward.
 */
export function keyboardPage<T>(keys: T[], buttonsPerPage: number, page: number): KeyboardPage<T> {
  if (keys.length <= buttonsPerPage) return { keys, firstIndex: 0, pageCount: 1, hasArrows: false };
  const perPage = buttonsPerPage - 2;
  const pageCount = Math.ceil(keys.length / perPage);
  const p = Math.min(Math.max(page, 0), pageCount - 1);
  const firstIndex = p * perPage;
  return { keys: keys.slice(firstIndex, firstIndex + perPage), firstIndex, pageCount, hasArrows: true };
}

/**
 * The text in the box: tile keys (levels 1, 2 and 4 of a tile game) are joined with
 * combineTilesToMakeWord; keyboard keys and syllables are joined as typed.
 */
export function typedText(lang: LanguageModel, word: Word, typed: ColombiaKey[]): string {
  if (typed.length > 0 && typed.every((k) => k.tile)) return combineTilesToMakeWord(lang, typed.map((k) => k.tile!), word, -1);
  return typed.map((k) => k.text).join("");
}

/**
 * Colombia.evaluateStatus. `correctPieces` are the word's tiles or syllables in order.
 * - complete: the typed text is the word.
 * - onTrack: the typed text starts the word (or the keys typed are the word's first pieces).
 * - rightTextWrongKeys: the typed text starts the word, but with keys other than the word's own
 *   pieces (not checked at level 3 of a tile game, whose keys are the keyboard's).
 * - wrong: anything else.
 */
export function evaluateAttempt(args: {
  attempt: string;
  correct: string;
  typed: string[];
  correctPieces: string[];
  checkPieces: boolean;
}): AttemptStatus {
  const { attempt, correct, typed, correctPieces, checkPieces } = args;
  if (attempt === correct) return "complete";
  if (correct.length <= attempt.length) return "wrong";
  const piecesMatch = (n: number) => typed.slice(0, n).every((t, i) => t === correctPieces[i]);
  const keysAreFirstPieces = checkPieces && typed.length <= correctPieces.length && piecesMatch(typed.length);
  if (!correct.startsWith(attempt) && !keysAreFirstPieces) return "wrong";
  if (!checkPieces) return "onTrack";
  return piecesMatch(typed.length) ? "onTrack" : "rightTextWrongKeys";
}

import { parseWordIntoTiles, randomInt, shuffle, type LanguageModel, type Random, type Syllable, type Tile, type Word } from "../../model";

/** Thailand.TYPES: the digit d of a challenge level means TYPES[d - 1]. */
export const TYPES = [
  "TILE_LOWER",
  "TILE_UPPER",
  "TILE_AUDIO",
  "WORD_TEXT",
  "WORD_IMAGE",
  "WORD_AUDIO",
  "SYLLABLE_TEXT",
  "SYLLABLE_AUDIO",
] as const;
export type ThaiType = (typeof TYPES)[number];

export interface ThailandLevel {
  /** The hundreds digit (challengeLevelThai): 1 random wrong choices, 2 distractors, 3 hardest. */
  distractorLevel: number;
  /** The tens digit: what the reference item is. */
  refType: ThaiType;
  /** The ones digit: what the four choices are. */
  choiceType: ThaiType;
}

/** Thailand.onCreate: splits a level such as 235 into 2, TILE_AUDIO and WORD_IMAGE. */
export function parseThailandLevel(challengeLevel: number): ThailandLevel | undefined {
  const s = String(challengeLevel);
  if (!/^[1-9][1-8][1-8]$/.test(s)) return undefined;
  return { distractorLevel: Number(s[0]), refType: TYPES[Number(s[1]) - 1], choiceType: TYPES[Number(s[2]) - 1] };
}

const isTileType = (t: ThaiType) => t.startsWith("TILE");
const isWordType = (t: ThaiType) => t.startsWith("WORD");
const isSyllableType = (t: ThaiType) => t.startsWith("SYLLABLE");

/**
 * The combinations whose choices Thailand.playAgain fills and whose answers respondToSelection
 * judges. The Android app crashes or shows blank buttons on any other combination.
 */
export function isSupportedLevel({ refType, choiceType }: ThailandLevel): boolean {
  if (isSyllableType(refType)) return choiceType === "WORD_TEXT" || choiceType === "WORD_IMAGE" || choiceType === "SYLLABLE_TEXT";
  return choiceType === "TILE_LOWER" || choiceType === "TILE_UPPER" || choiceType === "WORD_TEXT" || choiceType === "WORD_IMAGE";
}

/** WordList.stripInstructionCharacters: removes the syllable breaks "." and tile breaks "#". */
export const stripInstructionCharacters = (wordInLOP: string) => wordInLOP.replace(/[.#]/g, "");

const tilesCache = new WeakMap<LanguageModel, Map<Word, Tile[]>>();
function tilesOf(lang: LanguageModel, word: Word): Tile[] {
  let cache = tilesCache.get(lang);
  if (!cache) tilesCache.set(lang, (cache = new Map()));
  let tiles = cache.get(word);
  if (!tiles) cache.set(word, (tiles = parseWordIntoTiles(lang, word.wordInLOP, word)));
  return tiles;
}

const SILENT_OR_MARK = /^(PC|AD|D|T)$/;

/**
 * Thailand.firstAudibleTile: the word's first tile, skipping tiles that can be written first but
 * are not the first sound (placeholder consonants, diacritics, tone marks, and a leading vowel
 * that is not followed by a placeholder consonant).
 */
export function firstAudibleTile(lang: LanguageModel, word: Word): Tile | undefined {
  const tiles = tilesOf(lang, word);
  let tile = tiles[0];
  if (!tile) return undefined;
  if ((tile.typeOfThisTileInstance === "LV" && tiles[1]?.typeOfThisTileInstance !== "PC") || SILENT_OR_MARK.test(tile.typeOfThisTileInstance)) {
    tile = tiles[1];
  }
  let i = 2;
  while (tile && SILENT_OR_MARK.test(tile.typeOfThisTileInstance)) tile = tiles[i++];
  return tile;
}

/** The text of the syllable that the word starts with (SyllableList.parseWordIntoSyllables(word).get(0).text). */
export function firstSyllableText(lang: LanguageModel, word: Word): string | undefined {
  const first = word.wordInLOP.replace(/#/g, "").split(".").find((s) => s !== "");
  return first !== undefined && lang.syllableMap.has(first) ? first : undefined;
}

/** Bounds the Android loops that would otherwise spin forever on a pack with too few items. */
const MAX_TRIES = 2000;

const firstCharLower = (s: string) => s.charAt(0).toLowerCase();
const isCorV = (type: string) => /^(C|PC)$/.test(type) || type === "V";

/**
 * TileList.returnFourTileChoices: the correct tile and three others, shuffled. Level 1 takes random
 * tiles that start with a different letter; level 2 takes the correct tile's three distractors,
 * replacing one that is a shorter tile with the same first letter, or that is not a consonant or
 * vowel when the reference is, with a random tile. The Android app has no level 3 here; it is
 * played as level 2.
 */
export function returnFourTileChoices(lang: LanguageModel, correctTile: Tile, challengeLevel: number, refTileType: string, random: Random = Math.random): Tile[] {
  const choices: Tile[] = [correctTile];
  const stored: string[] = [correctTile.text];
  const pool = lang.tilesNoSAD;
  const randomTile = () => pool[randomInt(pool.length, random)];
  const refIsCorV = isCorV(refTileType);

  if (challengeLevel === 1) {
    let aTile = correctTile;
    for (let i = 0; i < 3; i++) {
      let first = true;
      for (
        let n = 0;
        n < MAX_TRIES &&
        (first ||
          stored.includes(aTile.text) ||
          firstCharLower(correctTile.text) === firstCharLower(aTile.text) ||
          (!isCorV(aTile.typeOfThisTileInstance) && refIsCorV));
        n++
      ) {
        aTile = randomTile();
        first = false;
      }
      stored.push(aTile.text);
      choices.push(aTile);
    }
  } else {
    for (let i = 0; i < 3; i++) {
      const found = lang.tileMap.get(correctTile.distractors[i]);
      let aTile: Tile | undefined = found && { ...found };
      const unsuitable = (t: Tile) =>
        (firstCharLower(t.text) === firstCharLower(correctTile.text) && t.text.length < correctTile.text.length) ||
        (refIsCorV && !isCorV(t.typeOfThisTileInstance));
      if (!aTile || unsuitable(aTile)) {
        const keepLooking = (t: Tile | undefined): t is undefined | Tile =>
          !t ||
          firstCharLower(t.text) === firstCharLower(correctTile.text) ||
          correctTile.distractors.includes(t.text) ||
          (refIsCorV && !isCorV(t.typeOfThisTileInstance));
        for (let n = 0; n < MAX_TRIES && keepLooking(aTile); n++) aTile = randomTile();
      }
      choices.push(aTile ?? randomTile());
    }
  }
  return shuffle(choices, random);
}

/**
 * WordList.returnFourWords: the reference word and three other words, shuffled, from the whole word
 * list. "Easy" words start with neither the reference tile nor one of its distractors, "moderate"
 * words start with a distractor, "hard" words start with the reference tile. Level 1 uses easy
 * words, level 2 moderate then easy, level 3 hard then moderate then easy. When the reference is a
 * tile, a word that starts with a longer tile with the same first letter (ch for c) is replaced.
 */
export function returnFourWords(lang: LanguageModel, refWord: Word, refTile: Tile, challengeLevel: number, refType: ThaiType, random: Random = Math.random): Word[] {
  const choices: Word[] = [refWord];
  const easy: Word[] = [];
  const moderate: Word[] = [];
  const hard: Word[] = [];
  const altsLower = refTile.distractors.slice(0, 3);
  const alts = refType === "TILE_UPPER" ? altsLower.map((a) => lang.tileMap.get(a)?.upper ?? a) : altsLower;
  const firstTile = (w: Word) => tilesOf(lang, w)[0];

  for (const w of lang.words) {
    const first = firstTile(w)?.text;
    if (first === undefined || w.wordInLOP === refWord.wordInLOP) continue;
    if (first === refTile.text) hard.push(w);
    else if (alts.includes(first)) moderate.push(w);
    else easy.push(w);
  }
  const easyS = shuffle(easy, random);
  const moderateS = shuffle(moderate, random);
  const hardS = shuffle(hard, random);
  const randomEasy = () => easyS[randomInt(easyS.length, random)];
  const conflicts = (w: Word) => {
    const t = firstTile(w);
    return !!t && firstCharLower(t.text) === firstCharLower(refTile.text) && t.text.length > refTile.text.length;
  };
  const refIsTile = isTileType(refType);

  for (let i = 0; i < 3; i++) {
    let w: Word | undefined;
    if (challengeLevel === 1) {
      w = easyS[i];
      if (refIsTile) {
        for (let n = 0; n < MAX_TRIES && easyS.length > 0 && (!w || conflicts(w) || choices.includes(w)); n++) w = randomEasy();
      }
    } else if (challengeLevel === 2) {
      if (refIsTile) {
        w = moderateS.length > i ? moderateS[i] : randomEasy();
        for (let n = 0; n < MAX_TRIES && easyS.length > 0 && (!w || conflicts(w)); n++) w = randomEasy();
      } else {
        w = moderateS.length > i ? moderateS[i] : easyS[i - moderateS.length];
      }
    } else {
      if (hardS.length > i) w = hardS[i];
      else if (moderateS.length > i - hardS.length) w = moderateS[i - hardS.length];
      else w = easyS[i - hardS.length - moderateS.length];
    }
    if (w) choices.push(w);
  }
  return shuffle(choices, random);
}

/**
 * SyllableList.returnFourWordChoices: a random word that starts with the reference syllable, and
 * three words that do not. Level 1 avoids words that start with the syllable's distractors; level 2
 * prefers them. The Android app has no level 3 here; it is played as level 2.
 */
export function returnFourWordChoices(lang: LanguageModel, refSyllableString: string, challengeLevel: number, random: Random = Math.random): Word[] {
  const words = lang.words;
  const refSyllable = lang.syllableMap.get(refSyllableString);
  const distractors = refSyllable?.distractors ?? [];
  const choices: Word[] = [];
  const added = new Set<string>();
  const randomWord = () => words[randomInt(words.length, random)];
  const add = (w: Word) => {
    choices.push(w);
    added.add(w.wordInLOP);
  };

  for (let n = 0; n < MAX_TRIES && choices.length === 0; n++) {
    const w = randomWord();
    if (firstSyllableText(lang, w) === refSyllableString) add(w);
  }
  if (challengeLevel === 1) {
    for (let n = 0; n < MAX_TRIES && choices.length < 4; n++) {
      const w = randomWord();
      const first = firstSyllableText(lang, w);
      if (first !== refSyllableString && !distractors.includes(first ?? "") && !added.has(w.wordInLOP)) add(w);
    }
  } else {
    for (let n = 0; n < words.length && choices.length < 4; n++) {
      const w = randomWord();
      const first = firstSyllableText(lang, w);
      if (first !== refSyllableString && distractors.includes(first ?? "") && !added.has(w.wordInLOP)) add(w);
    }
    for (let n = 0; n < MAX_TRIES && choices.length < 4; n++) {
      const w = randomWord();
      if (firstSyllableText(lang, w) !== refSyllableString && !added.has(w.wordInLOP)) add(w);
    }
  }
  return shuffle(choices, random);
}

/**
 * SyllableList.returnFourSyllableChoices: the reference syllable and three others. Level 1 takes
 * random syllables that are not its distractors; level 2 takes its distractors, then random
 * syllables. The Android app has no level 3 here; it is played as level 2.
 */
export function returnFourSyllableChoices(lang: LanguageModel, refSyllableString: string, challengeLevel: number, random: Random = Math.random): Syllable[] {
  const all = lang.syllables;
  const ref = lang.syllableMap.get(refSyllableString);
  if (!ref) return [];
  const choices: Syllable[] = [ref];
  const added = new Set([ref.text]);
  const randomSyllable = () => all[randomInt(all.length, random)];

  if (challengeLevel === 1) {
    for (let n = 0; n < MAX_TRIES && choices.length < 4; n++) {
      const s = randomSyllable();
      if (s.text !== refSyllableString && !ref.distractors.includes(s.text)) {
        added.add(s.text);
        choices.push(s);
      }
    }
  } else {
    for (const d of ref.distractors.slice(0, 3)) {
      const s = lang.syllableMap.get(d);
      if (s && !added.has(d)) {
        added.add(d);
        choices.push(s);
      }
    }
    for (let n = 0; n < MAX_TRIES && choices.length < 4; n++) {
      const s = randomSyllable();
      if (s.text !== refSyllableString && !added.has(s.text)) {
        added.add(s.text);
        choices.push(s);
      }
    }
  }
  return shuffle(choices, random);
}

export type Choice = { kind: "tile"; tile: Tile } | { kind: "word"; word: Word } | { kind: "syllable"; syllable: Syllable };

export interface ThailandRound {
  level: ThailandLevel;
  /** The tile that the round is about (for word references, the word's first audible tile). */
  refTile?: Tile;
  refTileType?: string;
  refWord?: Word;
  refSyllable?: Syllable;
  /** The reference as text: the tile (lower or upper case) or the syllable. */
  refString: string;
  choices: Choice[];
}

/**
 * The reference strings of the last three rounds, newest first (refStringLast,
 * refStringSecondToLast, refStringThirdToLast). Keep one across the rounds of a game.
 */
export type RecentRefs = string[];

/**
 * Thailand.playAgain: chooses the reference item, avoiding the last three, and its four choices.
 * `chooseWord` is GameActivity.chooseWord for the game's stage. Returns undefined for a level that
 * isSupportedLevel rejects.
 */
export function makeThailandRound(
  lang: LanguageModel,
  level: ThailandLevel,
  chooseWord: () => Word,
  recent: RecentRefs,
  random: Random = Math.random,
): ThailandRound | undefined {
  if (!isSupportedLevel(level)) return undefined;
  const { distractorLevel, refType, choiceType } = level;
  let refTile: Tile | undefined;
  let refTileType: string | undefined;
  let refWord: Word | undefined;
  let refSyllable: Syllable | undefined;
  let refString = "";

  const remember = (text: string) => {
    recent.unshift(text);
    recent.length = Math.min(recent.length, 3);
  };
  const isRecent = (s: string, ignoreCase: boolean) =>
    recent.slice(0, 3).some((r) => (ignoreCase ? r.toLowerCase() === s.toLowerCase() : r === s));
  /** Thailand.verifyFreshTile; it remembers the tile's lower-case text, even for an upper-case reference. */
  const verifyFreshTile = (freshChecks: number) => {
    if (!isRecent(refString, true) || freshChecks > 25) {
      remember(refTile!.text);
      return true;
    }
    return false;
  };

  if (isWordType(refType) || (isWordType(choiceType) && !isSyllableType(refType))) {
    const useUpper = !(refType === "TILE_LOWER" || refType === "TILE_AUDIO" || choiceType === "TILE_LOWER") && (refType === "TILE_UPPER" || choiceType === "TILE_UPPER");
    const bothWords = isWordType(refType) && isWordType(choiceType);
    const pickWord = () => {
      refWord = chooseWord();
      refTile = firstAudibleTile(lang, refWord);
      refString = refTile ? (useUpper ? refTile.upper : refTile.text) : "";
      refTileType = refTile?.typeOfThisTileInstance;
    };
    let fresh = false;
    for (let freshChecks = 0; !fresh && freshChecks < MAX_TRIES; ) {
      pickWord();
      freshChecks++;
      for (let n = 0; n < MAX_TRIES && (!refTile || (distractorLevel === 1 && refTileType === "T")); n++) {
        pickWord();
        if (bothWords) freshChecks++;
      }
      fresh = !!refTile && verifyFreshTile(freshChecks);
    }
  } else if (isSyllableType(refType) && isSyllableType(choiceType)) {
    const all = lang.syllables;
    for (let n = 0; n < MAX_TRIES; n++) {
      refSyllable = all[randomInt(all.length, random)];
      refString = refSyllable.text;
      if (!isRecent(refString, false) || n === MAX_TRIES - 1) {
        remember(refString);
        break;
      }
    }
  } else if (isSyllableType(refType)) {
    for (let n = 0; n < MAX_TRIES; n++) {
      refWord = chooseWord();
      const first = firstSyllableText(lang, refWord);
      if (first === undefined) continue;
      refSyllable = lang.syllableMap.get(first);
      refString = first;
      if (!isRecent(refString, false) || n === MAX_TRIES - 1) {
        remember(refString);
        break;
      }
    }
  } else {
    const pool = lang.tilesNoSAD;
    const pickTile = (upper: boolean) => {
      refTile = pool[randomInt(pool.length, random)];
      refString = upper ? refTile.upper : refTile.text;
      refTileType = refTile.typeOfThisTileInstance;
    };
    if (refType === "TILE_LOWER" || refType === "TILE_AUDIO") {
      let fresh = false;
      let freshChecks = 0;
      for (let n = 0; n < MAX_TRIES && (!fresh || !lang.CorV.includes(refTile!)); n++) {
        pickTile(false);
        freshChecks++;
        for (let m = 0; m < MAX_TRIES && distractorLevel === 1 && /^(T|AD|C|PC)$/.test(refTileType!); m++) {
          freshChecks++;
          pickTile(false);
        }
        fresh = verifyFreshTile(freshChecks);
      }
    } else {
      let fresh = false;
      let freshChecks = 0;
      for (let n = 0; n < MAX_TRIES && (!fresh || refTileType === "X"); n++) {
        pickTile(true);
        freshChecks++;
        for (let m = 0; m < MAX_TRIES && distractorLevel === 1 && /^(T|AD|D|PC)$/.test(refTileType!); m++) {
          freshChecks++;
          pickTile(true);
        }
        fresh = verifyFreshTile(freshChecks);
      }
    }
  }

  let choices: Choice[] = [];
  if (choiceType === "TILE_LOWER" || choiceType === "TILE_UPPER") {
    if (refTile) choices = returnFourTileChoices(lang, refTile, distractorLevel, refTileType ?? "", random).map((tile) => ({ kind: "tile", tile }));
  } else if (isWordType(choiceType) && !isSyllableType(refType)) {
    if (refWord && refTile) choices = returnFourWords(lang, refWord, refTile, distractorLevel, refType, random).map((word) => ({ kind: "word", word }));
  } else if (isSyllableType(refType) && isWordType(choiceType)) {
    choices = returnFourWordChoices(lang, refString, distractorLevel, random).map((word) => ({ kind: "word", word }));
  } else {
    choices = returnFourSyllableChoices(lang, refString, distractorLevel, random).map((syllable) => ({ kind: "syllable", syllable }));
  }
  return { level, refTile, refTileType, refWord, refSyllable, refString, choices };
}

/** The text that a choice button shows (empty for a picture). */
export function choiceText(round: ThailandRound, choice: Choice): string {
  if (choice.kind === "tile") return round.level.choiceType === "TILE_UPPER" ? choice.tile.upper : choice.tile.text;
  if (choice.kind === "word") return round.level.choiceType === "WORD_IMAGE" ? "" : stripInstructionCharacters(choice.word.wordInLOP);
  return choice.syllable.text;
}

/** The text that the reference item shows, when it is text. */
export function referenceText(round: ThailandRound): string {
  const t = round.level.refType;
  if (t === "WORD_TEXT") return stripInstructionCharacters(round.refWord?.wordInLOP ?? "");
  if (t === "TILE_LOWER" || t === "TILE_UPPER" || t === "SYLLABLE_TEXT") return round.refString;
  return "";
}

/** Thailand.respondToSelection: whether the choice at `index` matches the reference item. */
export function isCorrectChoice(lang: LanguageModel, round: ThailandRound, index: number): boolean {
  const { refType, choiceType } = round.level;
  const choice = round.choices[index];
  if (!choice) return false;
  const refWordText = stripInstructionCharacters(round.refWord?.wordInLOP ?? "");
  const refItemText = refType === "WORD_TEXT" || refType === "WORD_IMAGE" || refType === "WORD_AUDIO" ? refWordText : round.refString;
  const chosenItemText =
    choice.kind === "word" && choiceType === "WORD_IMAGE" ? stripInstructionCharacters(choice.word.wordInLOP) : choiceText(round, choice);

  if (choice.kind === "tile") {
    if (isTileType(refType)) return choiceType === "TILE_UPPER" ? chosenItemText === round.refTile?.upper : chosenItemText === round.refTile?.text;
    const first = round.refWord && firstAudibleTile(lang, round.refWord);
    return choiceType === "TILE_UPPER" ? chosenItemText === first?.upper : chosenItemText === first?.text;
  }
  if (choice.kind === "word") {
    if (refType === "TILE_LOWER" || refType === "TILE_AUDIO") {
      const first = firstAudibleTile(lang, choice.word);
      return first?.text === refItemText && first.typeOfThisTileInstance === round.refTileType;
    }
    if (refType === "TILE_UPPER") return refItemText === firstAudibleTile(lang, choice.word)?.upper;
    if (isSyllableType(refType)) return firstSyllableText(lang, choice.word) === refItemText;
    return refItemText === chosenItemText;
  }
  return refItemText === chosenItemText;
}

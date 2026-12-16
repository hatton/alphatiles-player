import {
  combineTilesToMakeWord,
  parseWordIntoSyllables,
  randomInt,
  shuffle,
  type LanguageModel,
  type Random,
  type Syllable,
  type Tile,
  type Word,
} from "../../model";

/**
 * Brazil's challenge levels: 1-3 blank a vowel, 4-6 a consonant, 7 a tone. Levels 1 and 4 offer
 * three random tiles of that kind, 2 and 5 the blanked tile's distractors, 3 and 6 every tile of
 * that kind (at most 15). In a syllable game (syllableGame "S") level 1 offers random syllables and
 * level 2 the syllable's distractors.
 */
export interface BrazilRound {
  word: Word;
  /** The word as shown while the player looks for the missing piece, with "__" in its place. */
  wordWithBlank: string;
  /** The text of the tile or syllable that the player must find. */
  correctText: string;
  /** The texts on the visible buttons, in button order. */
  choices: string[];
  /** The 15-button grid of brazil_cl3 (levels 3 and 6) instead of the 2x2 grid of brazil_cl1. */
  largeGrid: boolean;
}

const VOWEL_TYPES = /^(LV|AV|BV|FV|V)$/;
const BLANK = "__";
const MAX_BUTTONS = 15;

/** Whether a tile of this type may be the missing tile at this challenge level. */
export function isMissingKind(challengeLevel: number, type: string): boolean {
  if (challengeLevel >= 4 && challengeLevel <= 6) return type === "C";
  if (challengeLevel === 7) return type === "T";
  return VOWEL_TYPES.test(type);
}

/**
 * Brazil.removeTile: a random index of a tile of the level's kind that is not a SAD tile, or -1
 * when the word has none (Brazil.setWord then chooses another word).
 */
export function chooseBlankTileIndex(lang: LanguageModel, tiles: Tile[], challengeLevel: number, random: Random = Math.random): number {
  const sad = new Set(lang.SAD.map((t) => t.text));
  const eligible = tiles.flatMap((t, i) => (isMissingKind(challengeLevel, t.typeOfThisTileInstance) && !sad.has(t.text) ? [i] : []));
  return eligible.length === 0 ? -1 : eligible[randomInt(eligible.length, random)];
}

/**
 * Brazil.removeTile: the word with the tile at `index` replaced by "__". Khmer, Thai and Lao show
 * a missing consonant as the placeholder character (Khmer: a zero-width space before a vowel or
 * diacritic), so that the vowels around it still render.
 */
export function wordWithBlankTile(lang: LanguageModel, tiles: Tile[], word: Word, index: number): string {
  const correct = tiles[index];
  const blank: Tile = {
    text: BLANK,
    distractors: [],
    tileType: "",
    audioName: "",
    upper: "",
    tileTypeB: "",
    audioNameB: "",
    tileTypeC: "",
    audioNameC: "",
    iconicWord: "",
    stageOfFirstAppearance: 0,
    stageOfFirstAppearanceB: 0,
    stageOfFirstAppearanceC: 0,
    typeOfThisTileInstance: correct.typeOfThisTileInstance,
    stageOfFirstAppearanceForThisTileType: 1,
    audioForThisTileType: "",
  };
  if (correct.typeOfThisTileInstance === "C") {
    if (lang.scriptType === "Khmer") {
      const next = tiles[index + 1];
      blank.text = next && /^(V|AV|BV|D)$/.test(next.typeOfThisTileInstance) ? "\u200B" : lang.placeholderCharacter;
    } else if (lang.scriptType === "Thai" || lang.scriptType === "Lao") {
      blank.text = lang.placeholderCharacter;
    }
  }
  const withBlank = [...tiles];
  withBlank[index] = blank;
  return combineTilesToMakeWord(lang, withBlank, word, index);
}

/** Puts `correct` on button randomInt(slots) when no button shows it already. */
function ensureCorrectShown(choices: string[], correct: string, slots: number, random: Random): string[] {
  if (choices.includes(correct) || choices.length === 0) return choices;
  const copy = [...choices];
  copy[randomInt(Math.min(slots, copy.length), random)] = correct;
  return copy;
}

/** Brazil.setUpTiles: the button texts for a tile game. */
export function tileChoices(lang: LanguageModel, correctTile: Tile, challengeLevel: number, random: Random = Math.random): string[] {
  const correct = correctTile.text;
  const texts = (list: Tile[], n: number) => shuffle(list, random).slice(0, n).map((t) => t.text);
  switch (challengeLevel) {
    case 1:
      return ensureCorrectShown(texts(lang.VOWELS, 4), correct, 4, random);
    case 4:
      return ensureCorrectShown(texts(lang.CONSONANTS, 4), correct, 4, random);
    case 3: {
      const n = Math.min(MAX_BUTTONS, lang.VOWELS.length);
      return ensureCorrectShown(texts(lang.VOWELS, n), correct, n, random);
    }
    case 6: {
      const n = Math.min(MAX_BUTTONS, lang.CONSONANTS.length);
      return ensureCorrectShown(texts(lang.CONSONANTS, n), correct, n, random);
    }
    case 7: {
      const n = Math.min(4, lang.TONES.length);
      return ensureCorrectShown(texts(lang.TONES, n), correct, n, random);
    }
    default:
      // Levels 2 and 5: the correct tile and its three distractors, in random order.
      return shuffle([...new Set([correct, ...correctTile.distractors.filter((d) => d !== "")])], random);
  }
}

/** Brazil.setUpSyllables: the four button texts for a syllable game. */
export function syllableChoices(lang: LanguageModel, correct: Syllable, challengeLevel: number, random: Random = Math.random): string[] {
  if (challengeLevel === 1) {
    // Brazil puts a missing correct syllable on one of the first three buttons only.
    return ensureCorrectShown(shuffle(lang.SYLLABLES, random).slice(0, 4), correct.text, 3, random);
  }
  const answer = lang.syllableMap.get(correct.text) ?? correct;
  const set = new Set([correct.text, ...answer.distractors.filter((d) => d !== "")]);
  for (let i = 0; set.size < 4 && i < 1000 && lang.syllables.length > 0; i++) {
    set.add(lang.syllables[randomInt(lang.syllables.length, random)].text);
  }
  return shuffle([...set], random).slice(0, 4);
}

/** Brazil.setWord and Brazil.removeTile for a tile game, or undefined when the word has no tile of the level's kind. */
export function makeTileRound(lang: LanguageModel, word: Word, tiles: Tile[], challengeLevel: number, random: Random = Math.random): BrazilRound | undefined {
  const index = chooseBlankTileIndex(lang, tiles, challengeLevel, random);
  if (index < 0) return undefined;
  const correctTile = tiles[index];
  return {
    word,
    wordWithBlank: wordWithBlankTile(lang, tiles, word, index),
    correctText: correctTile.text,
    choices: tileChoices(lang, correctTile, challengeLevel, random),
    largeGrid: challengeLevel === 3 || challengeLevel === 6,
  };
}

/** Brazil.setWord and Brazil.removeTile for a syllable game, or undefined when the word has no syllable to blank. */
export function makeSyllableRound(lang: LanguageModel, word: Word, challengeLevel: number, random: Random = Math.random): BrazilRound | undefined {
  const syllables = parseWordIntoSyllables(lang, word);
  const sad = new Set(lang.SAD.map((t) => t.text));
  const eligible = syllables.flatMap((s, i) => (sad.has(s.text) ? [] : [i]));
  if (eligible.length === 0) return undefined;
  const index = eligible[randomInt(eligible.length, random)];
  const correct = syllables[index];
  return {
    word,
    wordWithBlank: syllables.map((s, i) => (i === index ? BLANK : s.text)).join(""),
    correctText: correct.text,
    choices: syllableChoices(lang, correct, challengeLevel, random),
    largeGrid: false,
  };
}

/** Brazil.playAgain: chooses words until one has a tile (or syllable) that the level can blank. */
export function makeBrazilRound(
  lang: LanguageModel,
  chooseWord: () => Word,
  parseTiles: (word: Word) => Tile[],
  challengeLevel: number,
  syllableGame: "T" | "S",
  random: Random = Math.random,
): BrazilRound {
  let round: BrazilRound | undefined;
  for (let i = 0; !round && i < 200; i++) {
    const word = chooseWord();
    round =
      syllableGame === "S"
        ? makeSyllableRound(lang, word, challengeLevel, random)
        : makeTileRound(lang, word, parseTiles(word), challengeLevel, random);
  }
  if (!round) throw new Error(`Brazil: no word in this stage has a tile that challenge level ${challengeLevel} can blank`);
  return round;
}

import { parseWordIntoTiles, parseWordIntoTilesPreliminary, getInstanceTypeForMixedTilePreliminary } from "./parseWord";
import type { LanguageModel, Tile, Word } from "./types";

type CombineContext = Pick<
  LanguageModel,
  "tileMap" | "tiles" | "MULTITYPE_TILES" | "placeholderCharacter" | "scriptType"
>;

const replaceAll = (s: string, find: string, by: string) => (find ? s.split(find).join(by) : s);

/**
 * GameActivity.combineTilesToMakeWord: joins a word's tiles, or a copy with one tile replaced, into
 * the string a reader sees. Use it instead of concatenating tile texts, because in complex scripts
 * a vowel can be written before the consonant that it follows in speech.
 * `indexOfReplacedTile` is the index of the tile that differs from the word's own tiles, or -1.
 */
export function combineTilesToMakeWord(
  lang: CombineContext,
  tilesInThisWordOption: Tile[],
  word: Word,
  indexOfReplacedTile = -1,
): string {
  if (tilesInThisWordOption.length === 0) return "";
  const p = lang.placeholderCharacter;
  const tilesInWordListWord = parseWordIntoTiles(lang, word.wordInLOP, word);
  let builder = "";
  let previousConsonant = "";
  let previousDiacritics = "";
  let previousAboveOrBelowVowel = "";
  let previousString = "";
  let previousTile: Tile | undefined;
  let replacedTile: Tile | undefined;

  if (indexOfReplacedTile > -1) replacedTile = tilesInWordListWord[indexOfReplacedTile];
  if (indexOfReplacedTile > 0) {
    previousTile = tilesInThisWordOption[indexOfReplacedTile - 1];
    previousString = previousTile.text;
    if (previousString.includes(p) && previousString.length === 2) {
      previousString = replaceAll(previousString, p, "");
    } else if (previousString.endsWith(p) && previousString.length - replaceAll(previousString, p, "").length > 1) {
      previousString = previousString.substring(0, previousString.length - 1);
    }
  }

  tilesInThisWordOption.forEach((thisTile, index) => {
    const type = thisTile.typeOfThisTileInstance;
    let stringToAppend = thisTile.text;
    if (stringToAppend.includes(p) && stringToAppend.length === 2) stringToAppend = replaceAll(stringToAppend, p, "");
    if (/^(C|PC)$/.test(type)) {
      previousConsonant = thisTile.text;
      previousAboveOrBelowVowel = "";
      previousDiacritics = "";
    }
    if (/^(D|AD)$/.test(type)) {
      previousDiacritics = thisTile.text;
      if (previousDiacritics.includes(p) && previousAboveOrBelowVowel.length === 2) {
        previousDiacritics = replaceAll(previousDiacritics, p, "");
      }
    }
    if (/^(AV|BV)$/.test(type)) {
      previousAboveOrBelowVowel = thisTile.text;
      if (previousAboveOrBelowVowel.includes(p) && previousAboveOrBelowVowel.length === 2) {
        previousAboveOrBelowVowel = replaceAll(previousAboveOrBelowVowel, p, "");
      }
    }

    let replacingLVwithOtherV = false;
    let replacingOtherVwithLV = false;
    if (replacedTile && replacedTile.text) {
      replacingLVwithOtherV = replacedTile.typeOfThisTileInstance === "LV";
      replacingOtherVwithLV =
        tilesInThisWordOption[indexOfReplacedTile].typeOfThisTileInstance === "LV" &&
        /^(AV|BV|FV|V)$/.test(replacedTile.typeOfThisTileInstance);
    }

    if (
      (replacingLVwithOtherV && index === indexOfReplacedTile && /^(AV|BV|FV|V)$/.test(type)) ||
      (replacingOtherVwithLV && index === indexOfReplacedTile - 1 && /^(C|PC)$/.test(type))
    ) {
      previousString = stringToAppend;
      previousTile = thisTile;
    } else if (
      replacingLVwithOtherV &&
      index === indexOfReplacedTile + 1 &&
      previousTile &&
      /^(AV|BV|FV)$/.test(previousTile.typeOfThisTileInstance)
    ) {
      builder += stringToAppend + previousString;
    } else if (
      replacingLVwithOtherV &&
      index === indexOfReplacedTile + 1 &&
      previousTile?.typeOfThisTileInstance === "V"
    ) {
      builder += replaceAll(previousString, p, stringToAppend);
    } else if (replacingOtherVwithLV && index === indexOfReplacedTile) {
      builder += stringToAppend + previousString;
    } else {
      if (p && stringToAppend.includes(p)) {
        let base = "";
        if (/^(D|AD)$/.test(type)) {
          base = previousConsonant + replaceAll(previousAboveOrBelowVowel, p, "");
          stringToAppend = replaceAll(stringToAppend, p, base);
        } else if (/^(AV|BV|FV|V)$/.test(type)) {
          base = previousConsonant + replaceAll(previousAboveOrBelowVowel, p, "") + replaceAll(previousDiacritics, p, "");
          stringToAppend = replaceAll(stringToAppend, p, base);
        } else if (type === "LV") {
          base = previousConsonant + replaceAll(previousDiacritics, p, "");
          stringToAppend = replaceAll(stringToAppend, p, "") + base;
        }
        builder = builder.substring(0, Math.max(0, builder.length - base.length));
      }
      builder += stringToAppend;
      previousString = stringToAppend;
      previousTile = thisTile;
    }
  });
  return stackInProperSequence(lang, builder, word);
}

/** GameActivity.stackInProperSequence: puts above-diacritics after above-vowels, and the like. */
export function stackInProperSequence(lang: CombineContext, assembled: string, word: Word): string {
  if (!assembled) return assembled;
  const p = lang.placeholderCharacter;
  let s = assembled;
  const prohibited = generateProhibitedCharSequences(lang, word);
  if (prohibited.length > 0) {
    for (let c1 = assembled.length - 2; c1 > -1; c1--) {
      const pair = s.charAt(c1) + s.charAt(c1 + 1);
      if (prohibited.includes(pair)) s = replaceAll(s, pair, s.charAt(c1 + 1) + s.charAt(c1));
    }
  }
  const first = s.charAt(0);
  const firstTile = lang.tileMap.get(first) ?? lang.tileMap.get(p + first);
  if (firstTile && /^(AV|BV|FV|AD)$/.test(firstTile.tileType) && s.length > 1) {
    s = s.charAt(1) + s.charAt(0) + s.substring(2);
  }
  return s;
}

function generateProhibitedCharSequences(lang: CombineContext, word: Word): string[] {
  const p = lang.placeholderCharacter;
  const AVs: string[] = [];
  const ADs: string[] = [];
  const FVs: string[] = [];
  const BVs: string[] = [];
  const add = (type: string, text: string) => {
    if (type === "AV") AVs.push(text);
    else if (type === "AD") ADs.push(text);
    else if (type === "FV") FVs.push(text);
    else if (type === "BV") BVs.push(text);
  };
  const lop = replaceAll(word.wordInLOP, ".", "");
  for (let i = 0; i < lop.length; i++) {
    const ch = lop.charAt(i);
    const tile = lang.tileMap.get(ch) ?? lang.tileMap.get(p + ch) ?? lang.tileMap.get(ch + p);
    if (!tile) continue;
    let type: string;
    if (lang.MULTITYPE_TILES.includes(tile.text)) {
      const prelim = parseWordIntoTilesPreliminary(lang, word.wordInLOP, word);
      let prelimIndex = -1;
      let charIndex = -1;
      for (const t of prelim) {
        charIndex += replaceAll(t.text, p, "").length;
        prelimIndex++;
        if (charIndex === i) break;
      }
      type = getInstanceTypeForMixedTilePreliminary(prelimIndex, prelim, word);
    } else {
      type = tile.tileType;
    }
    add(type, replaceAll(tile.text, p, ""));
  }
  for (const tile of lang.tiles) {
    if ((!lang.MULTITYPE_TILES.includes(tile.text) && tile.text.length === 1) || (tile.text.includes(p) && tile.text.length === 2)) {
      add(tile.tileType, replaceAll(tile.text, p, ""));
    }
  }
  const result: string[] = [];
  for (const d of ADs) for (const v of AVs) result.push(d + v);
  for (const d of ADs) for (const v of BVs) result.push(d + v);
  for (const f of FVs)
    for (const d of ADs) if (!lang.tileMap.has(f + d) && !lang.tileMap.has(p + f + d)) result.push(f + d);
  for (const d of ADs) result.push("_" + d);
  return result;
}

/** GameActivity.wordInLOPWithStandardizedSequenceOfCharacters: the word as the game shows it. */
export function standardizedWordText(lang: CombineContext, word: Word): string {
  return combineTilesToMakeWord(lang, parseWordIntoTiles(lang, word.wordInLOP, word), word, -1);
}

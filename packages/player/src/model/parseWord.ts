import type { LanguageModel, Tile, Word } from "./types";

type ParseContext = Pick<
  LanguageModel,
  "tileMap" | "MULTITYPE_TILES" | "placeholderCharacter" | "scriptType"
>;

const COMPLEX_SCRIPTS = /^(Thai|Lao|Khmer|Arabic)$/;
const MIXED_TYPES = ["C", "PC", "V", "X", "T", "-", "SAD", "LV", "AV", "BV", "FV", "D", "AD"];

export function isComplexScript(scriptType: string): boolean {
  return COMPLEX_SCRIPTS.test(scriptType);
}

/** The text of the longest tile (up to four UTF-16 units) that starts at `i`, or "" when none does. */
function longestTileAt(lang: ParseContext, s: string, i: number): { tileString: string; length: number } {
  const p = lang.placeholderCharacter;
  const has = (k: string) => lang.tileMap.has(k);
  const variants = (chars: string) => [chars, p + chars, chars + p, p + chars + p];
  let length = 0;
  for (let n = 1; n <= 4; n++) {
    if (i + n > s.length) break;
    const chars = s.substring(i, i + n);
    if (variants(chars).some(has)) length = n;
  }
  if (length === 0) return { tileString: "", length: 0 };
  const chars = s.substring(i, i + length);
  const tileString = variants(chars).find(has) ?? "";
  return { tileString, length };
}

function tokenize(lang: ParseContext, s: string): Tile[] {
  const result: Tile[] = [];
  for (let i = 0; i < s.length; i++) {
    const { tileString, length } = longestTileAt(lang, s, i);
    if (length > 1) i += length - 1;
    const tile = tileString ? lang.tileMap.get(tileString) : undefined;
    if (tile) result.push({ ...tile });
  }
  return result;
}

/** Start.TileList.getInstanceTypeForMixedTilePreliminary: reads the MixedTypes column (e.g. "C234X6"). */
export function getInstanceTypeForMixedTilePreliminary(index: number, tilesInWordPreliminary: Tile[], word: Word): string {
  const info = word.mixedDefs;
  if (MIXED_TYPES.includes(info)) return info;

  const numTiles = tilesInWordPreliminary.length;
  const infoArray: (string | undefined)[] = new Array(numTiles);
  for (let i = 0; i < numTiles; i++) {
    const n = String(i + 1);
    if (info.includes(n)) infoArray[i] = n;
  }
  let previousNumberEndIndex = 0;
  for (let i = 0; i < numTiles; i++) {
    let nextNumber = String(i + 2);
    let tilesInBetween = 1;
    if (infoArray[i] === undefined) {
      let nextNumberStartIndex = info.indexOf(nextNumber);
      let nextNumberInt = i + 2;
      while (nextNumberStartIndex === -1 && nextNumberInt <= numTiles) {
        nextNumberInt++;
        nextNumber = String(nextNumberInt);
        nextNumberStartIndex = info.indexOf(nextNumber);
        tilesInBetween++;
      }
      if (nextNumberStartIndex === -1 || nextNumberInt > numTiles) nextNumberStartIndex = info.length;
      const between = info.substring(previousNumberEndIndex, nextNumberStartIndex);
      if (tilesInBetween === 1) {
        infoArray[i] = between;
      } else {
        let type = "";
        for (let c = 1; c < between.length; c++) {
          const first = between.substring(0, c);
          if (MIXED_TYPES.includes(first)) type = first;
        }
        infoArray[i] = type;
      }
    }
    previousNumberEndIndex += infoArray[i]!.length;
  }
  return infoArray[index] ?? "";
}

/**
 * Start.TileList.parseWordIntoTilesPreliminary: splits a string into tiles, longest match first,
 * and sets each tile's type for this place in the word. When `stringToParse` is not the word
 * itself (a misspelling), a tile takes the word's type at the same index when the texts match.
 */
export function parseWordIntoTilesPreliminary(lang: ParseContext, stringToParse: string, word: Word): Tile[] {
  const refTiles = tokenize(lang, word.wordInLOP);
  const refFinal = refTiles.map((tile, index) => {
    const t = { ...tile };
    if (lang.MULTITYPE_TILES.includes(t.text)) {
      t.typeOfThisTileInstance = getInstanceTypeForMixedTilePreliminary(index, refTiles, word);
      if (t.typeOfThisTileInstance === t.tileTypeB) {
        t.stageOfFirstAppearanceForThisTileType = t.stageOfFirstAppearanceB;
        t.audioForThisTileType = t.audioNameB;
      } else if (t.typeOfThisTileInstance === t.tileTypeC) {
        t.stageOfFirstAppearanceForThisTileType = t.stageOfFirstAppearanceC;
        t.audioForThisTileType = t.audioNameC;
      } else {
        t.stageOfFirstAppearanceForThisTileType = t.stageOfFirstAppearance;
        t.audioForThisTileType = t.audioName;
      }
    } else {
      t.typeOfThisTileInstance = t.tileType;
      t.stageOfFirstAppearanceForThisTileType = t.stageOfFirstAppearance;
      t.audioForThisTileType = t.audioName;
    }
    return t;
  });
  if (stringToParse === word.wordInLOP) return refFinal;

  return tokenize(lang, stringToParse).map((t, i) => {
    const ref = refFinal[i];
    if (ref && t.text === ref.text) {
      t.typeOfThisTileInstance = ref.typeOfThisTileInstance;
      t.audioForThisTileType = ref.audioForThisTileType;
      t.stageOfFirstAppearanceForThisTileType = ref.stageOfFirstAppearanceForThisTileType;
    } else {
      t.typeOfThisTileInstance = t.tileType;
      t.audioForThisTileType = t.audioName;
      t.stageOfFirstAppearanceForThisTileType = t.stageOfFirstAppearance;
    }
    return t;
  });
}

/**
 * Start.TileList.parseWordIntoTiles. For most scripts this is the preliminary parse. For Thai, Lao,
 * Khmer and Arabic it then joins vowel parts written around a consonant into one complex vowel tile
 * and puts each syllable's tiles in the order in which they are pronounced.
 */
export function parseWordIntoTiles(lang: ParseContext, stringToParse: string, word: Word): Tile[] {
  const prelim = parseWordIntoTilesPreliminary(lang, stringToParse, word);
  if (!isComplexScript(lang.scriptType)) return prelim;
  const p = lang.placeholderCharacter || "◌";
  const find = (k: string) => {
    const t = lang.tileMap.get(k);
    return t ? { ...t } : undefined;
  };
  const isConsonant = (t: Tile) => /^(C|PC)$/.test(t.typeOfThisTileInstance);

  const out: Tile[] = [];
  let scan = 0;
  let currentConsonantIndex = 0;
  let previousConsonantIndex = -1;
  let nextConsonantIndex = prelim.length;
  let foundNextConsonant = false;

  while (scan < prelim.length) {
    let currentConsonant: Tile | undefined;
    foundNextConsonant = false;
    while (!foundNextConsonant && scan < prelim.length) {
      if (isConsonant(prelim[scan])) {
        currentConsonant = prelim[scan];
        currentConsonantIndex = scan;
        foundNextConsonant = true;
      }
      scan++;
    }
    if (!foundNextConsonant) currentConsonantIndex = prelim.length;

    foundNextConsonant = false;
    while (!foundNextConsonant && scan < prelim.length) {
      if (isConsonant(prelim[scan])) {
        nextConsonantIndex = scan;
        foundNextConsonant = true;
      }
      scan++;
    }
    if (!foundNextConsonant) nextConsonantIndex = prelim.length;

    let vowelStringSoFar = "";
    let vowelTypeSoFar = "";
    let diacriticStringSoFar = "";
    const SADTiles: Tile[] = [];
    const nonCombiningVowelsFromPreviousSyllable: Tile[] = [];
    for (let b = previousConsonantIndex + 1; b < currentConsonantIndex; b++) {
      const t = prelim[b];
      if (t.typeOfThisTileInstance === "LV") {
        vowelStringSoFar += t.text;
        if (vowelStringSoFar === t.text) vowelTypeSoFar = "LV";
        else if (lang.tileMap.has(vowelStringSoFar)) vowelTypeSoFar = lang.tileMap.get(vowelStringSoFar)!.tileType;
      } else if (t.typeOfThisTileInstance === "V") {
        nonCombiningVowelsFromPreviousSyllable.push(t);
      }
    }

    const nonComplexVsOrXs: Tile[] = [];
    for (let a = currentConsonantIndex + 1; a < nextConsonantIndex; a++) {
      const t = prelim[a];
      let s = t.text;
      const type = t.typeOfThisTileInstance;
      if (/^(AV|BV|FV)$/.test(type)) {
        if (lang.tileMap.has(vowelStringSoFar)) {
          if (vowelTypeSoFar === "LV") {
            if (!vowelStringSoFar.endsWith(p)) vowelStringSoFar += p;
          } else if (/^(AV|BV|FV)$/.test(vowelTypeSoFar) && !vowelStringSoFar.startsWith(p)) {
            vowelStringSoFar = p + vowelStringSoFar;
          }
        }
        if (vowelStringSoFar.includes(p) && s.includes(p)) s = s.split(p).join("");
        vowelStringSoFar += s;
        if (vowelStringSoFar === s) vowelTypeSoFar = type;
        else if (lang.tileMap.has(vowelStringSoFar)) vowelTypeSoFar = lang.tileMap.get(vowelStringSoFar)!.tileType;
      } else if (/^(AD|D)$/.test(type)) {
        if (diacriticStringSoFar && !diacriticStringSoFar.includes(p)) diacriticStringSoFar = p + diacriticStringSoFar;
        if (diacriticStringSoFar.includes(p) && s.includes(p)) s = s.split(p).join("");
        diacriticStringSoFar += s;
      } else if (type === "SAD") {
        SADTiles.push(t);
      } else if (!foundNextConsonant && /^(V|X)$/.test(type)) {
        nonComplexVsOrXs.push(t);
      }
    }

    out.push(...nonCombiningVowelsFromPreviousSyllable);
    if (currentConsonant) {
      const withoutP = diacriticStringSoFar.split(p).join("");
      if (diacriticStringSoFar && lang.tileMap.has(currentConsonant.text + withoutP)) {
        currentConsonant = find(currentConsonant.text + withoutP)!;
        diacriticStringSoFar = "";
      }
      const pushIf = (t: Tile | undefined) => {
        if (t) out.push(t);
      };
      if (vowelStringSoFar) {
        switch (vowelTypeSoFar) {
          case "LV":
            pushIf(find(vowelStringSoFar));
            out.push(currentConsonant);
            if (diacriticStringSoFar) pushIf(find(diacriticStringSoFar));
            break;
          case "AV":
          case "BV":
          case "V":
            out.push(currentConsonant);
            pushIf(find(vowelStringSoFar));
            if (diacriticStringSoFar) pushIf(find(diacriticStringSoFar));
            break;
          case "FV":
            out.push(currentConsonant);
            if (diacriticStringSoFar) pushIf(find(diacriticStringSoFar));
            pushIf(find(vowelStringSoFar));
            break;
        }
      } else {
        out.push(currentConsonant);
        if (diacriticStringSoFar) {
          const d = find(diacriticStringSoFar);
          if (d?.tileType === "AD") out.push(d);
        }
      }
      out.push(...nonComplexVsOrXs);
      if (diacriticStringSoFar) {
        const d = find(diacriticStringSoFar);
        if (d?.tileType === "D") out.push(d);
      }
      out.push(...SADTiles);
      previousConsonantIndex = currentConsonantIndex;
    }
    scan = nextConsonantIndex;
  }
  return out;
}

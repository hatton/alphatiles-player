import { parseWordIntoTiles } from "./parseWord";
import type { Game, Key, LanguageModel, Syllable, Tile, Word } from "./types";

/** pack.json's `tables`: each aa_<name>.txt as rows of cells, row 0 being the header. */
export type Tables = Record<string, string[][]>;

const cell = (row: string[], i: number) => row[i] ?? "";
const body = (tables: Tables, name: string) => (tables[name] ?? []).slice(1);

/** SettingsList.find / LangInfoList.find: the value of the first key that contains `label`. */
export function findSetting(map: Map<string, string>, label: string): string {
  for (const [k, v] of map) if (k.includes(label)) return v;
  return "";
}

function stageColumn(value: string): number {
  if (!/^[0-9]+$/.test(value)) return 1;
  const n = parseInt(value, 10);
  return n >= 1 && n <= 7 ? n : 1;
}

function buildTiles(tables: Tables): Tile[] {
  const tiles: Tile[] = [];
  for (const r of body(tables, "gametiles")) {
    const base = {
      text: cell(r, 0),
      distractors: [cell(r, 1), cell(r, 2), cell(r, 3)],
      tileType: cell(r, 4),
      audioName: cell(r, 5),
      upper: cell(r, 6),
      tileTypeB: cell(r, 7),
      audioNameB: cell(r, 8),
      tileTypeC: cell(r, 9),
      audioNameC: cell(r, 10),
      iconicWord: cell(r, 11),
      stageOfFirstAppearance: stageColumn(cell(r, 14)),
      stageOfFirstAppearanceB: stageColumn(cell(r, 15)),
      stageOfFirstAppearanceC: stageColumn(cell(r, 16)),
    };
    tiles.push({
      ...base,
      typeOfThisTileInstance: base.tileType,
      stageOfFirstAppearanceForThisTileType: base.stageOfFirstAppearance,
      audioForThisTileType: base.audioName,
    });
    if (base.tileTypeB !== "none") {
      tiles.push({
        ...base,
        typeOfThisTileInstance: base.tileTypeB,
        stageOfFirstAppearanceForThisTileType: base.stageOfFirstAppearanceB,
        audioForThisTileType: base.audioNameB,
      });
    }
    if (base.tileTypeC !== "none") {
      tiles.push({
        ...base,
        typeOfThisTileInstance: base.tileTypeC,
        stageOfFirstAppearanceForThisTileType: base.stageOfFirstAppearanceC,
        audioForThisTileType: base.audioNameC,
      });
    }
  }
  return tiles;
}

function keyValueTable(tables: Tables, name: string): Map<string, string> {
  const map = new Map<string, string>();
  for (const r of body(tables, name)) map.set(cell(r, 0), cell(r, 1));
  return map;
}

/** Start.onCreate: builds every list that the games read from the language's tables. */
export function buildLanguageModel(tables: Tables): LanguageModel {
  const settings = keyValueTable(tables, "settings");
  const langInfo = keyValueTable(tables, "langinfo");
  const bool = (label: string, fallback: boolean) => {
    const v = findSetting(settings, label);
    return v === "" ? fallback : v.trim().toLowerCase() === "true";
  };
  const num = (label: string, fallback: number) => {
    const v = parseFloat(findSetting(settings, label));
    return Number.isNaN(v) ? fallback : v;
  };

  const tiles = buildTiles(tables);
  const tileMap = new Map<string, Tile>();
  for (const t of tiles) tileMap.set(t.text, t);

  const lang: LanguageModel = {
    tiles,
    tilesNoSAD: tiles.filter(
      (t) =>
        t.typeOfThisTileInstance !== "SAD" &&
        !(t.audioForThisTileType === "zz_no_audio_needed" && t.typeOfThisTileInstance !== "PC"),
    ),
    tileMap,
    words: [],
    wordByLWC: new Map(),
    wordByLOP: new Map(),
    syllables: [],
    syllableMap: new Map(),
    keys: body(tables, "keyboard").map((r): Key => ({ text: cell(r, 0), color: cell(r, 1) })),
    games: body(tables, "games").map(
      (r): Game => ({
        number: cell(r, 0),
        country: cell(r, 1),
        level: cell(r, 2),
        color: cell(r, 3),
        instructionAudioName: cell(r, 4),
        instructionDuration: cell(r, 5),
        mode: cell(r, 6),
        stage: cell(r, 7),
      }),
    ),
    colors: body(tables, "colors").map((r) => cell(r, 2)),
    settings,
    langInfo,
    CONSONANTS: [],
    PLACEHOLDER_CONSONANTS: [],
    VOWELS: [],
    CorV: [],
    TONES: [],
    ADs: [],
    Ds: [],
    SAD: [],
    SILENT_PRELIMINARY_TILES: [],
    SILENT_PLACEHOLDER_CONSONANTS: [],
    MULTITYPE_TILES: [],
    SYLLABLES: [],
    tileStagesLists: [],
    wordStagesLists: [],
    hasTileAudio: bool("Has tile audio", false),
    hasSyllableAudio: bool("Has syllable audio", false),
    hasSyllableGames: false,
    differentiatesTileTypes: bool("Differentiates types of multitype symbols", false),
    changeArrowColor: bool("Change arrow colors", true),
    after12checkedTrackers: num("After 12 checked trackers", 3),
    stageCorrespondenceRatio: num("Stage correspondence ratio", 0.5),
    scriptType: findSetting(langInfo, "Script type"),
    scriptDirection: findSetting(langInfo, "Script direction (LTR or RTL)").trim() === "RTL" ? "RTL" : "LTR",
    placeholderCharacter: findSetting(settings, "Stand-in base for combining tiles") || " ",
    localAppName: findSetting(langInfo, "Game Name"),
  };

  for (const t of tiles) {
    const type = t.typeOfThisTileInstance;
    if (t.tileTypeB !== "none") {
      if (!lang.MULTITYPE_TILES.includes(t.text)) lang.MULTITYPE_TILES.push(t.text);
    } else if (type === "C") {
      lang.CONSONANTS.push(t);
      lang.CorV.push(t);
    } else if (type === "PC") lang.PLACEHOLDER_CONSONANTS.push(t);
    else if (/^(LV|BV|AV|FV|V)$/.test(type)) {
      lang.VOWELS.push(t);
      lang.CorV.push(t);
    } else if (type === "T") lang.TONES.push(t);
    else if (type === "D") lang.Ds.push(t);
    else if (type === "AD") lang.ADs.push(t);
    else if (type === "SAD") lang.SAD.push(t);
    if (t.audioForThisTileType === "zz_no_audio_needed") {
      (type === "PC" ? lang.SILENT_PLACEHOLDER_CONSONANTS : lang.SILENT_PRELIMINARY_TILES).push(t);
    }
  }

  for (const r of body(tables, "wordlist")) {
    const word: Word = {
      wordInLWC: cell(r, 0),
      wordInLOP: cell(r, 1),
      duration: parseInt(cell(r, 2), 10) || 0,
      mixedDefs: cell(r, 3),
      stageOfFirstAppearance: cell(r, 5),
    };
    lang.words.push(word);
    lang.wordByLWC.set(word.wordInLWC, word);
    lang.wordByLOP.set(word.wordInLOP, word);
  }

  lang.hasSyllableGames = lang.games.some((g) => g.mode === "S");
  if (lang.hasSyllableGames) {
    for (const r of body(tables, "syllables")) {
      const s: Syllable = {
        text: cell(r, 0),
        distractors: [cell(r, 1), cell(r, 2), cell(r, 3)],
        audioName: cell(r, 4),
        duration: parseInt(cell(r, 5), 10) || 0,
        color: cell(r, 6),
      };
      lang.syllables.push(s);
      lang.syllableMap.set(s.text, s);
      lang.SYLLABLES.push(s.text);
    }
  }

  for (let s = 1; s <= 7; s++) {
    lang.tileStagesLists.push(
      tiles.filter((t) => t.stageOfFirstAppearanceForThisTileType === s && t.typeOfThisTileInstance !== "SAD"),
    );
  }
  lang.wordStagesLists = buildWordStagesLists(lang);
  return lang;
}

/** Start.buildWordStagesLists: the stage in which each word first appears. */
function buildWordStagesLists(lang: LanguageModel): Word[][] {
  const firstLetterStageCorrespondence = findSetting(lang.settings, "First letter stage correspondence").toLowerCase() === "true";
  const maxLenSetting = parseInt(findSetting(lang.settings, "Stage 1-2 max word length"), 10);
  const stage1and2MaxWordLength = Number.isNaN(maxLenSetting) ? Infinity : maxLenSetting;

  let lastStage = 0;
  for (const t of lang.tiles) {
    lastStage = Math.max(lastStage, t.stageOfFirstAppearance, t.stageOfFirstAppearanceB, t.stageOfFirstAppearanceC);
  }
  const stageOf = new Map<Word, number>();
  const parsed = new Map<Word, Tile[]>();
  for (const w of lang.words) {
    stageOf.set(w, lastStage);
    parsed.set(w, parseWordIntoTiles(lang, w.wordInLOP, w));
  }

  for (let i = 5; i > -1; i--) {
    const cumulative = lang.tileStagesLists.slice(0, i + 1).flat();
    for (const w of lang.words) {
      const tilesInWord = parsed.get(w)!;
      let corresponding = 0;
      for (const t of tilesInWord) {
        const match = cumulative.some(
          (s) => s.text === t.text && (!lang.differentiatesTileTypes || s.typeOfThisTileInstance === t.typeOfThisTileInstance),
        );
        if (match) corresponding++;
      }
      if (corresponding / tilesInWord.length >= lang.stageCorrespondenceRatio) {
        stageOf.set(w, (i === 0 || i === 1) && tilesInWord.length > stage1and2MaxWordLength ? i + 2 : i + 1);
      }
    }
  }

  if (firstLetterStageCorrespondence) {
    for (const w of lang.words) {
      const first = parsed.get(w)![0];
      if (!first) continue;
      let stage = first.stageOfFirstAppearance;
      if (lang.MULTITYPE_TILES.includes(first.text)) {
        if (first.tileTypeB === first.typeOfThisTileInstance) stage = first.stageOfFirstAppearanceB;
        else if (first.tileTypeC === first.typeOfThisTileInstance) stage = first.stageOfFirstAppearanceC;
      }
      if (stage > stageOf.get(w)!) stageOf.set(w, stage);
    }
  }

  for (const w of lang.words) {
    if (/^[0-9]+$/.test(w.stageOfFirstAppearance)) {
      const s = parseInt(w.stageOfFirstAppearance, 10);
      if (s >= 1 && s <= 7) stageOf.set(w, s);
    }
  }

  const lists: Word[][] = Array.from({ length: 7 }, () => []);
  for (const w of lang.words) lists[Math.min(7, Math.max(1, stageOf.get(w)!)) - 1].push(w);
  return lists;
}

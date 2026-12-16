/** One row of aa_gametiles.txt, for one of its up to three types (Start.Tile). */
export interface Tile {
  text: string;
  /** Or1, Or2, Or3: the texts of three tiles that are easily confused with this one. */
  distractors: string[];
  tileType: string;
  audioName: string;
  upper: string;
  tileTypeB: string;
  audioNameB: string;
  tileTypeC: string;
  audioNameC: string;
  iconicWord: string;
  stageOfFirstAppearance: number;
  stageOfFirstAppearanceB: number;
  stageOfFirstAppearanceC: number;
  /** The type that this tile has in this place: tileType, tileTypeB or tileTypeC. */
  typeOfThisTileInstance: string;
  stageOfFirstAppearanceForThisTileType: number;
  audioForThisTileType: string;
}

/** One row of aa_wordlist.txt (Start.Word). */
export interface Word {
  /** The word in the language of wider communication. Also the name of its image and audio. */
  wordInLWC: string;
  /** The word in the language of play, with "." between syllables and "#" between ambiguous tiles. */
  wordInLOP: string;
  duration: number;
  mixedDefs: string;
  stageOfFirstAppearance: string;
}

/** One row of aa_syllables.txt (Start.Syllable). */
export interface Syllable {
  text: string;
  distractors: string[];
  audioName: string;
  duration: number;
  color: string;
}

/** One row of aa_keyboard.txt. `color` is an index into the colors table. */
export interface Key {
  text: string;
  color: string;
}

/** One row of aa_games.txt (Start.Game). */
export interface Game {
  number: string;
  country: string;
  level: string;
  color: string;
  instructionAudioName: string;
  instructionDuration: string;
  mode: string;
  stage: string;
}

export interface LanguageModel {
  /** Every tile, one entry per type of a multitype tile, in file order (Start.tileList). */
  tiles: Tile[];
  /** tiles without SAD tiles and without silent tiles other than placeholder consonants. */
  tilesNoSAD: Tile[];
  /** Tile text to tile; for a multitype tile, the entry of its last type (Start.tileHashMap). */
  tileMap: Map<string, Tile>;
  words: Word[];
  wordByLWC: Map<string, Word>;
  wordByLOP: Map<string, Word>;
  syllables: Syllable[];
  syllableMap: Map<string, Syllable>;
  keys: Key[];
  games: Game[];
  /** Hex codes from aa_colors.txt, indexed by color number (Start.colorList). */
  colors: string[];
  settings: Map<string, string>;
  langInfo: Map<string, string>;

  CONSONANTS: Tile[];
  PLACEHOLDER_CONSONANTS: Tile[];
  VOWELS: Tile[];
  CorV: Tile[];
  TONES: Tile[];
  ADs: Tile[];
  Ds: Tile[];
  SAD: Tile[];
  SILENT_PRELIMINARY_TILES: Tile[];
  SILENT_PLACEHOLDER_CONSONANTS: Tile[];
  /** Texts of the tiles that have a second or third type. */
  MULTITYPE_TILES: string[];
  SYLLABLES: string[];

  /** tileStagesLists[s] holds the tiles first introduced in stage s+1 (no SAD tiles). */
  tileStagesLists: Tile[][];
  /** wordStagesLists[s] holds the words first introduced in stage s+1. */
  wordStagesLists: Word[][];

  hasTileAudio: boolean;
  hasSyllableAudio: boolean;
  hasSyllableGames: boolean;
  differentiatesTileTypes: boolean;
  changeArrowColor: boolean;
  after12checkedTrackers: number;
  stageCorrespondenceRatio: number;
  /** "Thai", "Lao", "Khmer" or "Arabic" turn on the parsing of complex scripts. */
  scriptType: string;
  scriptDirection: "LTR" | "RTL";
  placeholderCharacter: string;
  localAppName: string;
}

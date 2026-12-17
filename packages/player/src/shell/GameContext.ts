import { createContext, useContext } from "react";
import type { LanguageModel, StageLists, Syllable, Tile, Word } from "../model";
import type { GameParams } from "./messaging";

export interface GameApi extends StageLists {
  lang: LanguageModel;
  params: GameParams;
  country: string;
  /** The ChallengeLevel column, as is (Thailand's three-digit codes included). */
  challengeLevel: number;
  syllableGame: "T" | "S";
  stage: number;
  gameNumber: number;
  /** Hex colors of the colors table (Start.colorList); index 0-3 are the usual button colors. */
  colors: string[];
  /** The game's own color (the `color` parameter, looked up in `colors`). */
  gameColor: string;

  /** GameActivity.chooseWord: a word of this stage that is not one of the last few chosen. */
  chooseWord(): Word;
  parseWordIntoTiles(word: Word, stringToParse?: string): Tile[];
  combineTilesToMakeWord(tiles: Tile[], word: Word, indexOfReplacedTile?: number): string;
  /** The word as the game shows it (wordInLOPWithStandardizedSequenceOfCharacters). */
  wordText(word: Word): string;
  /** URL of the word's picture (the image named wordInLWC), or of a "no image" picture. */
  wordImageUrl(word: Word): string;
  imageUrl(name: string): string | undefined;

  /**
   * All play* functions resolve when the sound has finished. While a word, tile, syllable or
   * correct sound plays, `busy` is true. The incorrect sound and the final fanfare leave `busy`
   * alone, so the player can answer again, or go on, before they end.
   */
  playWord(word: Word): Promise<void>;
  playTile(tile: Tile): Promise<void>;
  playSyllable(syllable: Syllable): Promise<void>;
  playAudio(name: string): Promise<void>;
  playCorrect(): Promise<void>;
  playIncorrect(): Promise<void>;
  playCorrectFinal(): Promise<void>;
  /** The correct sound, then the word; resolves when the word has ended. With `playFinalSound`, the final fanfare follows. */
  playCorrectSoundThenWord(word: Word, playFinalSound?: boolean): Promise<void>;
  busy: boolean;

  /**
   * Adds points; when pointsIncrease > 0 also fills a tracker. Posts progress to the host. After
   * every twelfth tracker the shell does what the pack's "After 12 checked trackers" setting says.
   */
  updatePointsAndTrackers(pointsIncrease: number): void;
  /** Posts an `answer` event to the host. */
  reportAnswer(correct: boolean): void;
  points: number;
  trackerCount: number;

  /** Increments when the player presses the advance arrow; remount your round on it. */
  roundNumber: number;
  /** True after winRound() in this round: the advance arrow is blue and works. */
  roundWon: boolean;
  /** Unlocks the advance arrow (repeatLocked = false) and turns it blue. */
  winRound(): void;
  /** Starts the next round at once, as the advance arrow does. */
  nextRound(): void;
  /** Posts `exit` to the host, as the home button does. */
  exit(): void;

  /** Elements of the bottom row that BottomRow.tsx puts a game's own buttons in. */
  bottomRowSlots: { start: HTMLElement | null; end: HTMLElement | null; advance: HTMLElement | null };
}

export const GameContext = createContext<GameApi | undefined>(undefined);

export function useGame(): GameApi {
  const api = useContext(GameContext);
  if (!api) throw new Error("useGame() must be called inside a game");
  return api;
}

import { parseWordIntoTiles } from "./parseWord";
import type { LanguageModel, Tile, Word } from "./types";

export type Random = () => number;
export const randomInt = (n: number, random: Random = Math.random) => Math.floor(random() * n);

export function shuffle<T>(items: readonly T[], random: Random = Math.random): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = randomInt(i + 1, random);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** The tiles and words that a game at `stage` may use (GameActivity.onCreate). */
export interface StageLists {
  cumulativeStageBasedTileList: Tile[];
  cumulativeStageBasedWordList: Word[];
  previousStagesTileList: Tile[];
  previousStagesWordList: Word[];
}

export function stageLists(lang: LanguageModel, stage: number): StageLists {
  const tilesUpTo = (n: number) => [
    ...lang.SAD,
    ...lang.tileStagesLists.slice(0, n).flat().filter((t) => !lang.SILENT_PRELIMINARY_TILES.includes(t)),
  ];
  return {
    cumulativeStageBasedTileList: tilesUpTo(stage),
    cumulativeStageBasedWordList: lang.wordStagesLists.slice(0, stage).flat(),
    previousStagesTileList: tilesUpTo(stage - 1),
    previousStagesWordList: lang.wordStagesLists.slice(0, stage - 1).flat(),
  };
}

/**
 * GameActivity.chooseWord: picks a word of the game's stage, weighted toward words new in that
 * stage, and never one of the last (up to 12) words in `lastWords`, which it updates.
 */
export function chooseWord(lang: LanguageModel, stage: number, lastWords: string[], random: Random = Math.random): Word {
  const lists = stageLists(lang, stage);
  let localStage = Math.min(7, Math.max(1, stage));
  while (localStage > 1 && lang.wordStagesLists[localStage - 1].length === 0) localStage--;
  const stage1 = lang.wordStagesLists[0];
  const stage1WordCount = stage1.length;
  const sizeOfLastXWords = Math.max(0, Math.min(stage1WordCount - 1, 12));

  for (let attempt = 0; ; attempt++) {
    let refWord: Word;
    if (localStage === 1) {
      const threshold = lang.stageCorrespondenceRatio + (1 - lang.stageCorrespondenceRatio) / 2;
      const higher: Word[] = [];
      const lower: Word[] = [];
      for (const word of stage1) {
        const tiles = parseWordIntoTiles(lang, word.wordInLOP, word);
        let nonSAD = tiles.length;
        let corresponding = 0;
        for (const t of tiles) {
          for (const s of lang.tileStagesLists[0]) {
            if (t.text !== s.text) continue;
            if (lang.differentiatesTileTypes) {
              if (s.typeOfThisTileInstance === "SAD") nonSAD--;
              if (s.typeOfThisTileInstance === t.typeOfThisTileInstance) {
                corresponding++;
                break;
              }
            } else {
              corresponding++;
              break;
            }
          }
        }
        (corresponding / nonSAD >= threshold ? higher : lower).push(word);
      }
      const useHigher = (randomInt(stage1WordCount, random) < stage1WordCount * 0.5 || lower.length === 0) && higher.length > 0;
      const pool = useHigher ? higher : lower;
      refWord = pool[randomInt(pool.length, random)];
    } else {
      const cumulative = lists.cumulativeStageBasedWordList;
      const newWords = lang.wordStagesLists[localStage - 1];
      const older = lists.previousStagesWordList;
      const useNew = randomInt(cumulative.length, random) < cumulative.length * 0.5 || older.length === 0;
      const pool = useNew ? newWords : older;
      refWord = pool[randomInt(pool.length, random)];
    }

    if (!lastWords.includes(refWord.wordInLOP) || attempt > 200) {
      if (sizeOfLastXWords > 0) {
        while (lastWords.length >= sizeOfLastXWords) lastWords.shift();
        lastWords.push(refWord.wordInLOP);
      }
      return refWord;
    }
  }
}

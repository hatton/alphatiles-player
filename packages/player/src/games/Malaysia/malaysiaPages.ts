import { paginate, type LanguageModel, type Word } from "../../model";

export const WORDS_PER_PAGE = 11;

/** Malaysia.assignPages: the words that are new in this stage, in word-list order, eleven to a page. */
export const wordPages = (lang: LanguageModel, stage: number): Word[][] => paginate(lang.wordStagesLists[stage - 1], WORDS_PER_PAGE);

/** Index in the colors table of the row's color: 0-4 going down, 7 in the middle, 4-0 going on. */
export function rowColorIndex(row: number): number {
  if (row < 5) return row;
  return row > 5 ? 10 - row : 7;
}

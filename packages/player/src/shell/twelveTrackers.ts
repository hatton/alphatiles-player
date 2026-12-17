/** How long the correct sound lasts, with the pause that the app leaves after it. */
const CORRECT_SOUND_MS = 1076;

/** What happens after an answer that fills every twelfth tracker, in milliseconds from the answer. */
export type AfterTwelveTrackers =
  | { kind: "playOn" }
  | { kind: "exit"; exitAt: number }
  | { kind: "celebrate"; celebrateAt: number; nextGameAt: number };

/**
 * GameActivity.updatePointsAndTrackers: the "After 12 checked trackers" setting. With 1 the player
 * plays on, with 2 the games menu returns, and with 3 the celebration shows and then the next game
 * begins. Any other number does nothing, as 1 does.
 */
export function afterTrackerFilled(trackerCount: number, setting: number): AfterTwelveTrackers {
  if (trackerCount > 0 && trackerCount % 12 === 0) {
    if (setting === 2) return { kind: "exit", exitAt: CORRECT_SOUND_MS };
    if (setting === 3) return { kind: "celebrate", celebrateAt: CORRECT_SOUND_MS + 1800, nextGameAt: 4500 };
  }
  return { kind: "playOn" };
}

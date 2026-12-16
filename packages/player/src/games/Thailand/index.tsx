import { useEffect, useRef, useState } from "react";
import { randomInt } from "../../model";
import { useGame } from "../../shell/GameContext";
import {
  choiceText,
  isCorrectChoice,
  isSupportedLevel,
  makeThailandRound,
  parseThailandLevel,
  referenceText,
  type RecentRefs,
  type ThailandLevel,
} from "./thailandLogic";
import clickForTileAudio from "./images/zz_click_for_tile_audio.png";
import clickForWordAudio from "./images/zz_click_for_word_audio.png";
import clickForSyllableAudio from "./images/zz_click_for_syllable_audio.png";
import "./thailand.css";

const CHOICE_GRAY = "#A9A9A9";

/**
 * Thailand: the player sees or hears a reference item (a tile, word or syllable, as text, picture or
 * sound) and picks the matching one of four choices. The three digits of the challenge level are
 * the distractor difficulty, the reference type and the choice type.
 */
export default function Thailand() {
  const game = useGame();
  const recent = useRef<RecentRefs>([]);
  const level = parseThailandLevel(game.challengeLevel);
  if (!level || !isSupportedLevel(level)) {
    return (
      <div className="at-message" data-testid="thailand-unsupported">
        Thailand {game.challengeLevel}: this combination of reference and choices is not available.
      </div>
    );
  }
  return <ThailandRoundView key={game.roundNumber} level={level} recent={recent.current} />;
}

/** Font size in cqw that fits `text` on one line of a box `widthCqw` wide. */
function fitText(text: string, widthCqw: number, maxCqw: number): string {
  const chars = Math.max(1, [...text].length);
  return `${Math.min(maxCqw, (widthCqw * 1.6) / chars)}cqw`;
}

function ThailandRoundView({ level, recent }: { level: ThailandLevel; recent: RecentRefs }) {
  const game = useGame();
  const [round] = useState(() => makeThailandRound(game.lang, level, game.chooseWord, recent)!);
  const [refColor] = useState(() => game.colors[randomInt(Math.min(4, game.colors.length))] ?? "#9C27B0");
  const [chosen, setChosen] = useState<number | undefined>();
  const won = chosen !== undefined;
  const { refType, choiceType } = level;

  const playReference = () => {
    if (refType.startsWith("SYLLABLE")) {
      return game.lang.hasSyllableAudio && round.refSyllable ? game.playSyllable(round.refSyllable) : Promise.resolve();
    }
    if (refType.startsWith("TILE")) return round.refTile ? game.playTile(round.refTile) : Promise.resolve();
    return round.refWord ? game.playWord(round.refWord) : Promise.resolve();
  };

  const playCorrectThenReference = async () => {
    if (refType.startsWith("WORD") && round.refWord) return game.playCorrectSoundThenWord(round.refWord);
    await game.playCorrect();
    if (!refType.startsWith("SYLLABLE") || game.lang.hasSyllableAudio) await playReference();
  };

  useEffect(() => {
    void playReference();
    // The reference plays once when the round starts, as in Thailand.playAgain.
  }, []);

  const choose = (i: number) => {
    if (isCorrectChoice(game.lang, round, i)) {
      setChosen(i);
      game.reportAnswer(true);
      game.updatePointsAndTrackers(1);
      game.winRound();
      void playCorrectThenReference();
    } else {
      game.reportAnswer(false);
      void game.playIncorrect();
    }
  };

  const refText = referenceText(round);
  const audioImage = refType === "TILE_AUDIO" ? clickForTileAudio : refType === "WORD_AUDIO" ? clickForWordAudio : refType === "SYLLABLE_AUDIO" ? clickForSyllableAudio : undefined;
  const refStyle =
    refType === "WORD_TEXT"
      ? { background: "#fff", color: "#000" }
      : refText
        ? { background: refColor, color: "#fff" }
        : undefined;
  const asRows = choiceType === "WORD_TEXT";

  return (
    <div className={`thailand ${asRows ? "thailand-rows" : "thailand-grid"}`} data-ref-type={refType} data-choice-type={choiceType}>
      <button
        className="thailand-ref"
        style={{ ...refStyle, fontSize: refText ? fitText(refText, 50, 30) : undefined }}
        disabled={game.busy}
        onClick={() => void playReference()}
        data-testid="reference"
      >
        {refType === "WORD_IMAGE" && round.refWord ? (
          <img src={game.wordImageUrl(round.refWord)} alt={round.refWord.wordInLWC} />
        ) : audioImage ? (
          <img src={audioImage} alt="" />
        ) : (
          refText
        )}
      </button>
      <div className="thailand-choices">
        {round.choices.map((choice, i) => {
          const text = choiceText(round, choice);
          const isImage = choiceType === "WORD_IMAGE" && choice.kind === "word";
          const highlighted = won && i === chosen;
          const style = isImage
            ? won && !highlighted
              ? { background: "#fff" }
              : undefined
            : highlighted
              ? { background: refColor, color: "#fff" }
              : { background: CHOICE_GRAY, color: "#000" };
          return (
            <button
              key={i}
              className="thailand-choice"
              style={{ ...style, fontSize: text ? fitText(text, asRows ? 88 : 40, asRows ? 9 : 22) : undefined }}
              disabled={game.busy || won}
              onClick={() => choose(i)}
              data-testid="choice"
              data-correct={isCorrectChoice(game.lang, round, i)}
            >
              {isImage ? won && !highlighted ? null : <img src={game.wordImageUrl(choice.word)} alt={choice.word.wordInLWC} /> : text}
            </button>
          );
        })}
      </div>
    </div>
  );
}

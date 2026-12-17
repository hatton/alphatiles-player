import { useEffect, useRef, useState } from "react";
import { randomInt } from "../../model";
import { useGame } from "../../shell/GameContext";
import { ImageBox, TextBox, useStage } from "../../shell/Stage";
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

function ThailandRoundView({ level, recent }: { level: ThailandLevel; recent: RecentRefs }) {
  const game = useGame();
  const stage = useStage();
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
  const refBox = asRows ? stage.square(0.01, 0.08, 0.99, 0.46) : stage.square(0.01, 0.1, 0.99, 0.42);
  const choiceBox = (i: number) => {
    if (asRows) return stage.box(0.01, 0.48 + i * 0.11, 0.99, 0.58 + i * 0.11);
    const x = i % 2 === 0 ? 0.01 : 0.51;
    const y = i < 2 ? 0.44 : 0.68;
    return stage.square(x, y, x + 0.48, y + 0.22);
  };
  const reference = { disabled: game.busy, onClick: () => void playReference(), "data-testid": "reference" };
  const refImage = refType === "WORD_IMAGE" && round.refWord ? game.wordImageUrl(round.refWord) : audioImage;

  return (
    <div data-ref-type={refType} data-choice-type={choiceType}>
      {refImage ? (
        <ImageBox box={refBox} src={refImage} alt={round.refWord?.wordInLWC} stretch {...reference} />
      ) : (
        <TextBox box={refBox} text={refText} min={asRows ? 15 : 5} max={150} style={refStyle} {...reference} />
      )}
      {round.choices.map((choice, i) => {
        const text = choiceText(round, choice);
        const isImage = choiceType === "WORD_IMAGE" && choice.kind === "word";
        const highlighted = won && i === chosen;
        const common = {
          disabled: game.busy || won,
          onClick: () => choose(i),
          "data-testid": "choice",
          "data-correct": isCorrectChoice(game.lang, round, i),
        };
        if (isImage) {
          const src = won && !highlighted ? undefined : game.wordImageUrl(choice.word);
          return <ImageBox key={i} box={choiceBox(i)} src={src} alt={choice.word.wordInLWC} stretch {...common} />;
        }
        return (
          <TextBox
            key={i}
            box={choiceBox(i)}
            text={text}
            max={asRows ? 100 : 50}
            style={highlighted ? { background: refColor, color: "#fff" } : { background: CHOICE_GRAY, color: "#000" }}
            {...common}
          />
        );
      })}
    </div>
  );
}

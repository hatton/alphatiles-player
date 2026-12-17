import { useEffect, useState } from "react";
import { stripInstructionCharacters } from "../../model";
import { useGame } from "../../shell/GameContext";
import { ImageBox, TextBox, useStage, type Box, type StageApi } from "../../shell/Stage";
import { makeGeorgiaRound } from "./georgiaLogic";

/** Georgia: the player hears a word, sees its picture, and picks the tile (or syllable) that it starts with. */
export default function Georgia() {
  const { roundNumber } = useGame();
  return <GeorgiaRound key={roundNumber} />;
}

function GeorgiaRound() {
  const game = useGame();
  const stage = useStage();
  const [round] = useState(() => makeGeorgiaRound(game.lang, game.chooseWord, game.challengeLevel, game.syllableGame));
  const [chosen, setChosen] = useState<number | undefined>();
  const won = chosen !== undefined;

  useEffect(() => {
    if (round) void game.playWord(round.word);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [round]);

  if (!round) return <div className="at-message">No word of this language starts with a consonant or a vowel tile.</div>;

  const choose = (i: number) => {
    const correct = round.choices[i] === round.correct;
    game.reportAnswer(correct);
    if (!correct) {
      void game.playIncorrect();
      return;
    }
    setChosen(i);
    game.updatePointsAndTrackers(1);
    game.winRound();
    void game.playCorrectSoundThenWord(round.word);
  };

  const syllables = game.syllableGame === "S";
  const word = stripInstructionCharacters(round.word.wordInLOP);
  const choiceBox = (i: number) => {
    if (syllables) {
      const y = 0.38 + Math.floor(i / 3) * 0.09;
      return stage.box([0.01, 0.35, 0.67][i % 3], y, [0.33, 0.65, 0.99][i % 3], y + 0.08);
    }
    const x = 0.01 + (i % 6) * 0.165;
    const y = 0.56 + Math.floor(i / 6) * 0.12;
    return stage.square(x, y, x + 0.155, y + 0.11);
  };
  return (
    <>
      <ImageBox
        box={pictureBox(stage, syllables)}
        src={game.wordImageUrl(round.word)}
        alt={round.word.wordInLWC}
        disabled={game.busy}
        onClick={() => game.playWord(round.word)}
        data-testid="word-image"
      />
      <TextBox
        box={syllables ? stage.box(0.01, 0.3, 0.99, 0.36) : stage.box(0.01, 0.46, 0.99, 0.54)}
        text={won ? word : ""}
        size={50}
        pad={0}
        data-testid="word-text"
      />
      {round.choices.map((text, i) => (
        <TextBox
          key={text}
          box={choiceBox(i)}
          text={text}
          style={won && i !== chosen ? { background: "#A9A9A9", color: "#000" } : { background: game.colors[i % 5], color: "#fff" }}
          disabled={game.busy || won}
          onClick={() => choose(i)}
          data-testid="choice"
          data-correct={text === round.correct}
        />
      ))}
    </>
  );
}

/** The picture has a size in dp: 243 by 246 in the tile layout and 166 by 154 in the syllable layout. */
function pictureBox(stage: StageApi, syllables: boolean): Box {
  const w = stage.dp(syllables ? 166 : 243) / stage.width;
  const h = stage.dp(syllables ? 154 : 246) / stage.height;
  const [top, bottom, bias] = syllables ? [0.08, 0.33, 0.034] : [0.06, stage.dp(388) / stage.height, 0.306];
  const y = top + (bottom - top - h) * bias;
  return stage.box(0.5 - w / 2, y, 0.5 + w / 2, y + h);
}

import { useState } from "react";
import { useGame } from "../../shell/GameContext";
import { ImageBox, TextBox, useStage } from "../../shell/Stage";
import { makeEcuadorRound } from "./ecuadorLogic";

/** Ecuador: the player reads a word at the top and finds the same word among scattered boxes. */
export default function Ecuador() {
  const { roundNumber } = useGame();
  return <EcuadorRound key={roundNumber} />;
}

function EcuadorRound() {
  const game = useGame();
  const stage = useStage();
  const [round] = useState(() => makeEcuadorRound(game.cumulativeStageBasedWordList, stage.width / stage.height));
  const [chosen, setChosen] = useState<number | undefined>();
  const won = chosen !== undefined;

  if (!round) return <div className="at-message">This game needs nine words.</div>;

  const choose = (i: number) => {
    const correct = round.choices[i] === round.correct;
    game.reportAnswer(correct);
    if (!correct) {
      void game.playIncorrect();
      return;
    }
    setChosen(i);
    game.updatePointsAndTrackers(2);
    game.winRound();
    void game.playCorrectSoundThenWord(round.word);
  };

  const image = game.imageUrl(round.word.wordInLWC + "2") ?? game.wordImageUrl(round.word);
  return (
    <>
      <TextBox box={stage.box(0.01, 0.08, 0.75, 0.18)} text={round.correct} min={25} max={40} data-testid="target-word" />
      <ImageBox
        box={stage.square(0.75, 0.08, 0.95, 0.18)}
        src={image}
        alt={round.word.wordInLWC}
        disabled={game.busy}
        onClick={() => game.playWord(round.word)}
        data-testid="word-image"
      />
      {round.choices.map((text, i) => {
        const { x, y, width, height } = round.boxes[i];
        return (
          <TextBox
            key={i}
            box={stage.box(x, y, x + width, y + height)}
            text={text}
            min={12}
            pad={1}
            style={won && i !== chosen ? { background: "#A9A9A9", color: "#000" } : { background: game.colors[i % 5], color: "#fff" }}
            disabled={game.busy || won}
            onClick={() => choose(i)}
            data-testid="choice"
            data-correct={text === round.correct}
          />
        );
      })}
    </>
  );
}

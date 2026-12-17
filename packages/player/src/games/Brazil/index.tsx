import { useEffect, useState } from "react";
import { useGame } from "../../shell/GameContext";
import { ImageBox, TextBox, useStage } from "../../shell/Stage";
import { makeBrazilRound } from "./brazilRound";

/** Brazil: the player sees a word with one tile (or syllable) missing and picks the missing one. */
export default function Brazil() {
  const { roundNumber } = useGame();
  return <BrazilRound key={roundNumber} />;
}

function BrazilRound() {
  const game = useGame();
  const stage = useStage();
  const [round] = useState(() =>
    makeBrazilRound(game.lang, game.chooseWord, (w) => game.parseWordIntoTiles(w), game.challengeLevel, game.syllableGame),
  );
  const [chosen, setChosen] = useState<number | undefined>();
  const won = chosen !== undefined;

  useEffect(() => {
    void game.playWord(round.word);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [round]);

  const choose = (i: number) => {
    if (game.busy || won) return;
    if (round.choices[i] === round.correctText) {
      setChosen(i);
      game.reportAnswer(true);
      game.updatePointsAndTrackers(1);
      game.winRound();
      void game.playCorrectSoundThenWord(round.word);
    } else {
      game.reportAnswer(false);
      void game.playIncorrect();
    }
  };

  const large = round.largeGrid;
  const choiceBox = (i: number) => {
    if (large) {
      const x = 0.01 + (i % 6) * 0.167;
      const y = 0.61 + Math.floor(i / 6) * 0.1;
      return stage.square(x, y, x + 0.145, y + 0.1);
    }
    // The first two choices fill the column at the start edge.
    const x = i < 2 ? 0.01 : 0.51;
    const y = i % 2 === 0 ? 0.69 : 0.81;
    return stage.box(x, y, x + 0.48, y + 0.1);
  };
  return (
    <>
      <ImageBox
        box={stage.square(0.01, 0.08, 0.99, large ? 0.44 : 0.52)}
        src={game.wordImageUrl(round.word)}
        alt={round.word.wordInLWC}
        disabled={game.busy}
        onClick={() => game.playWord(round.word)}
        data-testid="word-image"
      />
      <TextBox
        box={large ? stage.box(0.01, 0.44, 0.99, 0.61) : stage.box(0.01, 0.54, 0.99, 0.67)}
        text={won ? game.wordText(round.word) : round.wordWithBlank}
        data-testid="word"
      />
      {round.choices.map((text, i) => (
        <TextBox
          key={i}
          box={choiceBox(i)}
          text={text}
          style={won && i !== chosen ? { background: "#A9A9A9", color: "#000" } : { background: game.colors[i % 5], color: "#fff" }}
          disabled={game.busy || won}
          onClick={() => choose(i)}
          data-testid="choice"
          data-correct={text === round.correctText}
        />
      ))}
    </>
  );
}

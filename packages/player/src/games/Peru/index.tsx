import { useState } from "react";
import { useGame } from "../../shell/GameContext";
import { ImageBox, TextBox, useStage } from "../../shell/Stage";
import { makePeruRound } from "./peruChoices";

/** Peru: the player sees a picture and picks its correct spelling among four. */
export default function Peru() {
  const { roundNumber } = useGame();
  return <PeruRound key={roundNumber} />;
}

function PeruRound() {
  const game = useGame();
  const stage = useStage();
  const [round] = useState(() => {
    let word = game.chooseWord();
    let tiles = game.parseWordIntoTiles(word);
    for (let i = 0; tiles.length < 2 && i < 100; i++) {
      word = game.chooseWord();
      tiles = game.parseWordIntoTiles(word);
    }
    return { word, ...makePeruRound(game.lang, word, tiles, game.challengeLevel) };
  });
  const [chosen, setChosen] = useState<number | undefined>();
  const won = chosen !== undefined;

  const choose = (i: number) => {
    if (round.choices[i] === round.choices[round.correctIndex]) {
      setChosen(i);
      game.reportAnswer(true);
      game.updatePointsAndTrackers(2);
      game.winRound();
      void game.playCorrectSoundThenWord(round.word);
    } else {
      game.reportAnswer(false);
      void game.playIncorrect();
    }
  };

  return (
    <>
      <ImageBox
        box={stage.square(0.01, 0.07, 0.99, 0.46)}
        src={game.wordImageUrl(round.word)}
        alt={round.word.wordInLWC}
        disabled={game.busy}
        onClick={() => game.playWord(round.word)}
        data-testid="word-image"
      />
      {round.choices.map((text, i) => (
        <TextBox
          key={i}
          box={stage.box(0.01, 0.48 + i * 0.11, 0.99, 0.58 + i * 0.11)}
          text={text}
          style={won && i !== chosen ? { background: "#A9A9A9", color: "#000" } : { background: game.colors[i], color: "#fff" }}
          disabled={game.busy || won}
          onClick={() => choose(i)}
          data-testid="choice"
          data-correct={i === round.correctIndex}
        />
      ))}
    </>
  );
}

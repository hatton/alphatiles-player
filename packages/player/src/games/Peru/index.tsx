import { useState } from "react";
import { useGame } from "../../shell/GameContext";
import { makePeruRound } from "./peruChoices";
import "./peru.css";

/** Peru: the player sees a picture and picks its correct spelling among four. */
export default function Peru() {
  const { roundNumber } = useGame();
  return <PeruRound key={roundNumber} />;
}

function PeruRound() {
  const game = useGame();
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
    <div className="peru">
      <button className="peru-image" disabled={game.busy || won} onClick={() => game.playWord(round.word)} data-testid="word-image">
        <img src={game.wordImageUrl(round.word)} alt={round.word.wordInLWC} />
      </button>
      {round.choices.map((text, i) => {
        const grayed = won && i !== chosen;
        return (
          <button
            key={i}
            className="peru-choice"
            style={grayed ? { background: "#A9A9A9", color: "#000" } : { background: game.colors[i] }}
            disabled={game.busy || won}
            onClick={() => choose(i)}
            data-testid="choice"
            data-correct={i === round.correctIndex}
          >
            {text}
          </button>
        );
      })}
    </div>
  );
}

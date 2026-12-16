import { useEffect, useState } from "react";
import { useGame } from "../../shell/GameContext";
import { makeBrazilRound } from "./brazilRound";
import "./brazil.css";

/** Brazil: the player sees a word with one tile (or syllable) missing and picks the missing one. */
export default function Brazil() {
  const { roundNumber } = useGame();
  return <BrazilRound key={roundNumber} />;
}

function BrazilRound() {
  const game = useGame();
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

  return (
    <div className={round.largeGrid ? "brazil brazil-large" : "brazil"} dir={game.lang.scriptDirection === "RTL" ? "rtl" : undefined}>
      <button className="brazil-image" disabled={game.busy} onClick={() => game.playWord(round.word)} data-testid="word-image">
        <img src={game.wordImageUrl(round.word)} alt={round.word.wordInLWC} />
      </button>
      <div className="brazil-word" data-testid="word">
        {won ? game.wordText(round.word) : round.wordWithBlank}
      </div>
      <div className="brazil-choices">
        {round.choices.map((text, i) => {
          const grayed = won && i !== chosen;
          return (
            <button
              key={i}
              className="brazil-choice"
              style={grayed ? { background: "#A9A9A9", color: "#000" } : { background: game.colors[i % 5] }}
              disabled={game.busy || won}
              onClick={() => choose(i)}
              data-testid="choice"
              data-correct={text === round.correctText}
            >
              {text}
            </button>
          );
        })}
      </div>
    </div>
  );
}

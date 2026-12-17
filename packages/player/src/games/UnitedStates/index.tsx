import { useState } from "react";
import { useGame } from "../../shell/GameContext";
import { ImageBox, TextBox, useStage } from "../../shell/Stage";
import { builtWord, isSolved, makeUnitedStatesRound, type Selections } from "./unitedStatesLogic";

/** Guidelines of united_states_cl1, cl2 and cl3. */
const LAYOUTS = {
  1: { image: 0.45, word: [0, 0.47, 1, 0.62], tops: [0.64, 0.78], height: 0.13, step: 0.2, width: 0.18 },
  2: { image: 0.48, word: [0.01, 0.5, 0.99, 0.65], tops: [0.67, 0.77], height: 0.08, step: 0.145, width: 0.135 },
  3: { image: 0.48, word: [0.01, 0.5, 0.99, 0.65], tops: [0.67, 0.77], height: 0.06, step: 0.11, width: 0.1 },
};

/** UnitedStates: the player spells the pictured word by choosing one of two tiles for each place in it. */
export default function UnitedStates() {
  const { roundNumber } = useGame();
  return <UnitedStatesRound key={roundNumber} />;
}

function UnitedStatesRound() {
  const game = useGame();
  const stage = useStage();
  const { lang } = game;
  const [round] = useState(() => makeUnitedStatesRound(lang, game.chooseWord, game.challengeLevel, game.syllableGame));
  const [selections, setSelections] = useState<Selections>([]);
  const [lastPair, setLastPair] = useState(-1);

  if (!round) return <div className="at-message">No word of this language is short enough for this level.</div>;

  const won = isSolved(lang, round, selections, lastPair);
  const text = builtWord(lang, round, selections, lastPair);

  const choose = (pair: number, piece: 0 | 1) => {
    const next = round.pairs.map((_, i) => (i === pair ? piece : selections[i]));
    setSelections(next);
    setLastPair(pair);
    if (isSolved(lang, round, next, pair)) {
      game.reportAnswer(true);
      game.updatePointsAndTrackers(2);
      game.winRound();
      void game.playCorrectSoundThenWord(round.word);
    }
  };

  const background = (pair: number, piece: number) => {
    if (selections[pair] === undefined) return game.colors[Math.floor(((pair * 2) % 5) / 2)];
    return selections[pair] === piece ? game.colors[pair % 5] : "#A9A9A9";
  };

  const layout = LAYOUTS[game.challengeLevel === 2 || game.challengeLevel === 3 ? game.challengeLevel : 1];
  const [wordStart, wordTop, wordEnd, wordBottom] = layout.word;

  return (
    <>
      <ImageBox
        box={stage.square(0.01, 0.08, 0.99, layout.image)}
        src={game.wordImageUrl(round.word)}
        alt={round.word.wordInLWC}
        disabled={game.busy}
        onClick={() => game.playWord(round.word)}
        data-testid="word-image"
      />
      <TextBox box={stage.box(wordStart, wordTop, wordEnd, wordBottom)} text={text} bold={won} style={{ color: won ? "#006400" : "#000" }} data-testid="built-word" />
      {round.pairs.map((pair, i) =>
        pair.map((piece, j) => {
          const x = 0.01 + i * layout.step;
          return (
            <TextBox
              key={`${i}-${j}`}
              box={stage.square(x, layout.tops[j], x + layout.width, layout.tops[j] + layout.height)}
              text={piece.text}
              className="at-raised"
              style={{ background: background(i, j), color: selections[i] === 1 - j ? "#000" : "#fff" }}
              disabled={game.busy || won}
              onClick={() => choose(i, j as 0 | 1)}
              data-testid="choice"
              data-correct={piece.correct}
            />
          );
        }),
      )}
    </>
  );
}

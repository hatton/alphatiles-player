import { useCallback, useRef, useState } from "react";
import { parseWordIntoTilesPreliminary, type Word } from "../../model";
import { useGame } from "../../shell/GameContext";
import { allSolved, BLANK, chooseWords, isSlideable, makeBoard, movesForChallengeLevel, partitionWordsByTileCount, slide, solvedRows, type Board } from "./chinaLogic";
import "./china.css";

/** China: a sliding-tile puzzle; the rows of the grid must spell the four pictured words. */
export default function China() {
  const { roundNumber } = useGame();
  return <ChinaRound key={roundNumber} />;
}

interface Pools {
  three: Word[];
  four: Word[];
}

function ChinaRound() {
  const game = useGame();
  const { lang } = game;
  const pools = useRef<Pools | undefined>(undefined);
  const [round] = useState(() => {
    const fresh = () => partitionWordsByTileCount(lang, lang.words);
    let p = (pools.current ??= fresh());
    for (let attempt = 0; attempt < 20; attempt++) {
      const words = chooseWords(p.three, p.four);
      if (!words) {
        p = fresh();
        continue;
      }
      const board = makeBoard(words, (w) => parseWordIntoTilesPreliminary(lang, w.wordInLOP, w), movesForChallengeLevel(game.challengeLevel));
      if (board) return { words, board };
    }
    return undefined;
  });
  const [board, setBoard] = useState<Board>(round?.board ?? []);
  const [solved, setSolved] = useState<boolean[]>(() => (round ? solvedRows(lang, round.board, round.words) : []));
  const [finished, setFinished] = useState(false);

  const onTile = useCallback(
    (index: number) => {
      if (!round || finished || game.busy) return;
      const next = slide(board, index);
      const rows = solvedRows(lang, next, round.words);
      setBoard(next);
      setSolved(rows);
      if (allSolved(rows)) {
        setFinished(true);
        game.reportAnswer(true);
        game.winRound();
        game.updatePointsAndTrackers(4);
        void game.playCorrectFinal();
      }
    },
    [round, finished, game, board, lang],
  );

  if (!round) return <div className="china">Not enough three- and four-tile words in this language.</div>;

  const imageFor = (word: Word) => game.imageUrl(word.wordInLWC + "2") ?? game.wordImageUrl(word);

  return (
    <div className="china">
      <div className="china-board">
        {board.map((text, i) => {
          const blank = text === BLANK;
          const row = Math.floor(i / 4);
          const green = !blank && solved[row];
          return (
            <button
              key={i}
              className={`china-tile${blank ? " blank" : ""}${green ? " solved" : ""}`}
              disabled={blank || finished}
              data-testid="tile"
              data-blank={blank}
              data-slideable={isSlideable(board, i)}
              onClick={() => onTile(i)}
            >
              {text}
            </button>
          );
        })}
        {round.words.map((word, i) => (
          <button key={`p${i}`} className="china-picture" style={{ gridRow: i + 1 }} data-testid="picture" disabled={game.busy} onClick={() => game.playWord(word)}>
            <img src={imageFor(word)} alt={word.wordInLWC} />
          </button>
        ))}
      </div>
    </div>
  );
}

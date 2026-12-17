import { useCallback, useRef, useState } from "react";
import { parseWordIntoTilesPreliminary, type Word } from "../../model";
import { useGame } from "../../shell/GameContext";
import { ImageBox, TextBox, useStage } from "../../shell/Stage";
import { allSolved, BLANK, chooseWords, isSlideable, makeBoard, movesForChallengeLevel, partitionWordsByTileCount, slide, solvedRows, type Board } from "./chinaLogic";

/** China: a sliding-tile puzzle; the rows of the grid must spell the four pictured words. */
export default function China() {
  const { roundNumber } = useGame();
  return <ChinaRound key={roundNumber} />;
}

/** Top and bottom guidelines of the four rows. */
const ROWS = [
  [0.1, 0.27],
  [0.31, 0.48],
  [0.52, 0.68],
  [0.72, 0.88],
];

interface Pools {
  three: Word[];
  four: Word[];
}

function ChinaRound() {
  const game = useGame();
  const stage = useStage();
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

  if (!round) return <div className="at-message">Not enough three- and four-tile words in this language.</div>;

  const imageFor = (word: Word) => game.imageUrl(word.wordInLWC + "2") ?? game.wordImageUrl(word);

  return (
    <>
      {board.map((text, i) => {
        const blank = text === BLANK;
        const [top, bottom] = ROWS[Math.floor(i / 4)];
        const x = 0.01 + (i % 4) * 0.18;
        return (
          <TextBox
            key={i}
            box={stage.square(x, top, x + 0.16, bottom)}
            text={text}
            size={28}
            style={{ background: blank ? "#fff" : solved[Math.floor(i / 4)] ? "#4CAF50" : "#000", color: "#fff" }}
            disabled={finished || game.busy || !isSlideable(board, i)}
            data-testid="tile"
            data-blank={blank}
            data-slideable={isSlideable(board, i)}
            onClick={() => onTile(i)}
          />
        );
      })}
      {round.words.map((word, i) => (
        <ImageBox
          key={`p${i}`}
          box={stage.square(0.73, ROWS[i][0], 0.99, ROWS[i][1])}
          src={imageFor(word)}
          alt={word.wordInLWC}
          data-testid="picture"
          disabled={game.busy}
          onClick={() => game.playWord(word)}
        />
      ))}
    </>
  );
}

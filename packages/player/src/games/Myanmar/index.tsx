import { useEffect, useState } from "react";
import { stripInstructionCharacters } from "../../model";
import { useGame } from "../../shell/GameContext";
import { ImageBox, TextBox, useStage } from "../../shell/Stage";
import { SIZE, chooseWords, findWord, lineBetween, makeBoard, pressTile, selectionMethod } from "./myanmarLogic";

const SELECTED = { 1: "#FFEB3B", 2: "#FFFF00" };

/** Myanmar: a word search. The player finds the pictured words in a grid of tiles. */
export default function Myanmar() {
  const { roundNumber } = useGame();
  return <MyanmarRound key={roundNumber} />;
}

function MyanmarRound() {
  const game = useGame();
  const stage = useStage();
  const { lang } = game;
  const [board] = useState(() => {
    const words = chooseWords(lang, game.chooseWord);
    return words && makeBoard(lang, words, game.challengeLevel);
  });
  const [method] = useState(() => selectionMethod(lang));
  const [selection, setSelection] = useState<number[]>([]);
  const [found, setFound] = useState<boolean[]>(() => board?.words.map(() => false) ?? []);
  const [cellColors, setCellColors] = useState<Record<number, string>>({});
  const [cleared, setCleared] = useState<boolean[]>(() => board?.words.map((_, w) => !board.placed[w]) ?? []);
  const [shownWord, setShownWord] = useState("");

  useEffect(() => {
    if (!board) game.exit();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!board) return null;
  const goal = board.placed.filter(Boolean).length;
  const foundCount = found.filter(Boolean).length;
  const done = foundCount === goal;

  const takeWord = async (w: number, cells: number[]) => {
    const count = foundCount + 1;
    const color = game.colors[count % 5];
    const last = count === goal;
    setSelection([]);
    setFound(found.with(w, true));
    setCellColors({ ...cellColors, ...Object.fromEntries(cells.map((c) => [c, color])) });
    setShownWord(method === 1 ? game.wordText(board.words[w]) : "");
    if (last) {
      game.reportAnswer(true);
      game.updatePointsAndTrackers(count);
      game.winRound();
    }
    await game.playCorrectSoundThenWord(board.words[w], last);
    setCleared((c) => c.with(w, true));
  };

  const press = (cell: number) => {
    const next = method === 2 ? pressTile(selection, cell) : [...selection, cell];
    if (!next) {
      void game.playIncorrect();
      return;
    }
    const cells = method === 2 ? next : next.length === 2 ? lineBetween(next[0], next[1]) : undefined;
    const w = cells && cells.length > 1 ? findWord(lang, board, found, cells, method === 1) : -1;
    if (w !== -1) void takeWord(w, cells!);
    else setSelection(method === 1 && next.length === 2 ? [] : next);
  };

  const columnStart = (c: number) => 0.01 + c * 0.14143;
  return (
    <>
      {board.words.map(
        (word, w) =>
          !cleared[w] && (
            <ImageBox
              key={w}
              box={stage.square(columnStart(w), 0.08, columnStart(w) + 0.13142, 0.16)}
              src={game.imageUrl(word.wordInLWC + "2") ?? game.wordImageUrl(word)}
              alt={word.wordInLWC}
              disabled={game.busy}
              onClick={() => {
                setShownWord(stripInstructionCharacters(word.wordInLOP));
                void game.playWord(word);
              }}
              data-testid="word-image"
              data-word={word.wordInLWC}
            />
          ),
      )}
      <TextBox box={stage.box(0.01, 0.18, 0.99, 0.27)} text={shownWord} min={10} data-testid="shown-word" />
      {board.tiles.map((tile, cell) => {
        const selected = selection.includes(cell);
        const color = cellColors[cell];
        const x = columnStart(cell % SIZE);
        const y = 0.29 + Math.floor(cell / SIZE) * 0.09;
        return (
          <TextBox
            key={cell}
            box={stage.box(x, y, x + 0.13142, y + 0.08)}
            text={tile.text}
            style={{ background: selected ? SELECTED[method] : (color ?? "#FFFFFF"), color: color && !selected ? "#FFFFFF" : "#000000" }}
            disabled={game.busy || done}
            onClick={() => press(cell)}
            data-testid="tile"
            data-selected={selected}
            data-found={!!color}
          />
        );
      })}
    </>
  );
}

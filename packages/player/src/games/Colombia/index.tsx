import { useRef, useState } from "react";
import { parseWordIntoSyllables } from "../../model";
import { useGame } from "../../shell/GameContext";
import { ImageBox, TextBox, useStage } from "../../shell/Stage";
import {
  BOX_COLORS,
  SYLLABLES_PER_PAGE,
  TILES_PER_PAGE,
  buildKeys,
  evaluateAttempt,
  keyboardPage,
  typedText,
  type AttemptStatus,
  type ColombiaKey,
} from "./colombiaLogic";
import deleteImg from "./images/zz_deletetext.png";
import backwardGreen from "./images/zz_backward_green.png";
import backwardInactive from "./images/zz_backward_inactive.png";
import forwardGreen from "./images/zz_forward_green.png";
import forwardInactive from "./images/zz_forward_inactive.png";

/** Colombia: the player sees a picture and spells its word on an on-screen keyboard. */
export default function Colombia() {
  const { roundNumber } = useGame();
  return <ColombiaRound key={roundNumber} />;
}

function ColombiaRound() {
  const game = useGame();
  const stage = useStage();
  const { lang, syllableGame, challengeLevel } = game;
  const [round] = useState(() => {
    const word = game.chooseWord();
    const tiles = game.parseWordIntoTiles(word);
    const syllables = syllableGame === "S" ? parseWordIntoSyllables(lang, word) : [];
    const keys = buildKeys(lang, syllableGame, challengeLevel, tiles, syllables);
    const correctPieces = syllableGame === "S" ? syllables.map((s) => s.text) : tiles.map((t) => t.text);
    return { word, keys, correctPieces, correct: game.wordText(word) };
  });
  const [typed, setTyped] = useState<ColombiaKey[]>([]);
  const [page, setPage] = useState(0);
  const lastStatus = useRef<AttemptStatus>("onTrack");

  const statusOf = (keys: ColombiaKey[]) =>
    evaluateAttempt({
      attempt: typedText(lang, round.word, keys),
      correct: round.correct,
      typed: keys.map((k) => k.text),
      correctPieces: round.correctPieces,
      checkPieces: syllableGame === "S" || challengeLevel !== 3,
    });
  const text = typedText(lang, round.word, typed);
  const status = statusOf(typed);
  const complete = status === "complete";

  const update = (next: ColombiaKey[]) => {
    setTyped(next);
    const nextStatus = statusOf(next);
    if (nextStatus === "complete") {
      game.reportAnswer(true);
      game.updatePointsAndTrackers(4);
      game.winRound();
      void game.playCorrectSoundThenWord(round.word);
    } else if (nextStatus === "wrong" && lastStatus.current !== "wrong") {
      game.reportAnswer(false);
    }
    lastStatus.current = nextStatus;
  };

  const buttonsPerPage = syllableGame === "S" ? SYLLABLES_PER_PAGE : TILES_PER_PAGE;
  const shown = keyboardPage(round.keys, buttonsPerPage, page);
  const locked = game.busy || complete;
  const rtl = lang.scriptDirection === "RTL";

  const inSyllables = syllableGame === "S";
  const keyBox = (i: number) => {
    if (inSyllables) {
      const y = 0.44 + Math.floor(i / 3) * 0.08;
      return stage.box([0.01, 0.34, 0.67][i % 3], y, [0.33, 0.66, 0.99][i % 3], y + 0.07);
    }
    const x = 0.01 + (i % 7) * 0.141;
    const y = 0.47 + Math.floor(i / 7) * 0.09;
    return stage.box(x, y, x + 0.134, y + 0.08);
  };
  return (
    <>
      <ImageBox
        box={inSyllables ? stage.square(0.01, 0.08, 0.99, 0.3) : stage.square(0.144, 0.08, 0.849, 0.33)}
        src={game.wordImageUrl(round.word)}
        alt={round.word.wordInLWC}
        disabled={game.busy}
        onClick={() => game.playWord(round.word)}
        data-testid="word-image"
      />
      <TextBox
        box={inSyllables ? stage.box(0.01, 0.32, 0.76, 0.42) : stage.box(0.01, 0.35, 0.708, 0.45)}
        text={text}
        style={{ background: BOX_COLORS[status], color: complete ? "#FFFFFF" : "#000000" }}
        data-testid="typed-word"
        data-status={status}
      />
      <ImageBox
        box={inSyllables ? stage.box(0.76, 0.32, 1, 0.42) : stage.box(0.715, 0.35, 0.99, 0.45)}
        src={deleteImg}
        mirrored={rtl}
        disabled={locked || typed.length === 0}
        onClick={() => update(typed.slice(0, -1))}
        aria-label="Delete"
        data-testid="delete"
      />
      {shown.keys.map((key, i) => (
        <TextBox
          key={shown.firstIndex + i}
          box={keyBox(i)}
          text={key.text}
          bold={!inSyllables}
          style={{ background: key.color, color: "#fff" }}
          disabled={locked}
          onClick={() => update([...typed, key])}
          data-testid="key"
        />
      ))}
      {shown.hasArrows && (
        <>
          <ImageBox
            box={keyBox(buttonsPerPage - 2)}
            src={page === 0 ? backwardInactive : backwardGreen}
            stretch
            mirrored={rtl}
            disabled={page === 0}
            onClick={() => setPage(page - 1)}
            aria-label="Previous keys"
            data-testid="keys-back"
          />
          <ImageBox
            box={keyBox(buttonsPerPage - 1)}
            src={page >= shown.pageCount - 1 ? forwardInactive : forwardGreen}
            stretch
            mirrored={rtl}
            disabled={page >= shown.pageCount - 1}
            onClick={() => setPage(page + 1)}
            aria-label="More keys"
            data-testid="keys-forward"
          />
        </>
      )}
    </>
  );
}

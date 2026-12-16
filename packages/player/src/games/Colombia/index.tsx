import { useRef, useState } from "react";
import { parseWordIntoSyllables } from "../../model";
import { useGame } from "../../shell/GameContext";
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
import "./colombia.css";

/** Colombia: the player sees a picture and spells its word on an on-screen keyboard. */
export default function Colombia() {
  const { roundNumber } = useGame();
  return <ColombiaRound key={roundNumber} />;
}

function ColombiaRound() {
  const game = useGame();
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

  return (
    <div className={`colombia colombia-${syllableGame === "S" ? "syllables" : "tiles"}`} dir={rtl ? "rtl" : "ltr"}>
      <button className="colombia-image" disabled={game.busy} onClick={() => game.playWord(round.word)} data-testid="word-image">
        <img src={game.wordImageUrl(round.word)} alt={round.word.wordInLWC} />
      </button>
      <div className="colombia-word-row">
        <div
          className="colombia-word"
          style={{ background: BOX_COLORS[status], color: complete ? "#FFFFFF" : "#000000" }}
          data-testid="typed-word"
          data-status={status}
        >
          {text}
        </div>
        <button
          className="colombia-delete"
          disabled={locked || typed.length === 0}
          onClick={() => update(typed.slice(0, -1))}
          aria-label="Delete"
          data-testid="delete"
        >
          <img src={deleteImg} alt="" className={rtl ? "colombia-mirror" : undefined} />
        </button>
      </div>
      <div className="colombia-keys" data-testid="keyboard">
        {shown.keys.map((key, i) => (
          <button
            key={shown.firstIndex + i}
            className="colombia-key"
            style={{ background: key.color }}
            disabled={locked}
            onClick={() => update([...typed, key])}
            data-testid="key"
          >
            {key.text}
          </button>
        ))}
        {shown.hasArrows && (
          <>
            {Array.from({ length: buttonsPerPage - 2 - shown.keys.length }, (_, i) => (
              <span key={`gap${i}`} />
            ))}
            <button className="colombia-arrow" disabled={page === 0} onClick={() => setPage(page - 1)} aria-label="Previous keys" data-testid="keys-back">
              <img src={page === 0 ? backwardInactive : backwardGreen} alt="" className={rtl ? "colombia-mirror" : undefined} />
            </button>
            <button
              className="colombia-arrow"
              disabled={page >= shown.pageCount - 1}
              onClick={() => setPage(page + 1)}
              aria-label="More keys"
              data-testid="keys-forward"
            >
              <img src={page >= shown.pageCount - 1 ? forwardInactive : forwardGreen} alt="" className={rtl ? "colombia-mirror" : undefined} />
            </button>
          </>
        )}
      </div>
    </div>
  );
}

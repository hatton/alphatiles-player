import { useEffect, useRef, useState } from "react";
import { useGame } from "../../shell/GameContext";
import cardBack from "./cardBack.png";
import {
  COLUMNS,
  QUICK_VIEW_MS,
  cardCountForLevel,
  makeMemoryCards,
  mismatchDelayMs,
  pairColor,
  resolvePair,
  selectCard,
  selectedIndexes,
  stripInstructionCharacters,
  type MemoryCard,
} from "./mexicoLogic";
import "./mexico.css";

/** Mexico: memory game. Every word is a text card and a picture card; the player pairs them. */
export default function Mexico() {
  const { roundNumber } = useGame();
  return <MexicoBoard key={roundNumber} />;
}

function MexicoBoard() {
  const game = useGame();
  const cardCount = cardCountForLevel(game.challengeLevel);
  const [cards, setCards] = useState<MemoryCard[]>(() => makeMemoryCards(game.chooseWord, cardCount) ?? []);
  const [inputLocked, setInputLocked] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const cardsRef = useRef(cards);
  cardsRef.current = cards;

  useEffect(() => {
    if (cards.length === 0) game.exit();
    return () => clearTimeout(timer.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const checkPair = () => {
    const outcome = resolvePair(cardsRef.current);
    if (!outcome) return;
    if (!outcome.matched) {
      timer.current = setTimeout(() => {
        setCards(outcome.cards);
        setInputLocked(false);
      }, mismatchDelayMs(game.lang.settings));
      return;
    }
    setCards(outcome.cards);
    const word = game.lang.wordByLWC.get(cardsRef.current[outcome.first].wordInLWC);
    if (outcome.boardDone) {
      game.reportAnswer(true);
      game.updatePointsAndTrackers(cardCount / 2);
      game.winRound();
    }
    const played = word ? game.playCorrectSoundThenWord(word, outcome.boardDone) : Promise.resolve();
    void played.then(() => setInputLocked(false));
  };

  const flip = (index: number) => {
    if (inputLocked || game.busy) return;
    const next = selectCard(cardsRef.current, index);
    if (next === cardsRef.current) return;
    setCards(next);
    cardsRef.current = next;
    if (selectedIndexes(next).length === 2) {
      setInputLocked(true);
      timer.current = setTimeout(checkPair, QUICK_VIEW_MS);
    }
  };

  const rows = Math.ceil(cardCount / COLUMNS);
  return (
    <div className="mexico">
      <div className="mexico-grid" style={{ "--cols": COLUMNS, "--rows": rows } as React.CSSProperties} data-testid="memory-grid">
        {cards.map((card, i) => {
          const faceUp = card.state !== "UNSELECTED";
          const paired = card.state === "PAIRED";
          const word = game.lang.wordByLWC.get(card.wordInLWC);
          const text = stripInstructionCharacters(card.wordInLOP);
          let content: React.ReactNode = null;
          let style: React.CSSProperties = { backgroundImage: `url(${cardBack})` };
          if (paired) {
            style = { color: pairColor(game.colors, i) };
            content = text;
          } else if (faceUp && card.kind === "TEXT") {
            style = {};
            content = text;
          } else if (faceUp && word) {
            style = { backgroundImage: `url(${game.wordImageUrl(word)})` };
          }
          return (
            <button
              key={i}
              className="mexico-card"
              style={style}
              onClick={() => flip(i)}
              data-testid="card"
              data-state={card.state}
              data-word={faceUp ? card.wordInLWC : undefined}
              data-kind={faceUp ? card.kind : undefined}
            >
              {content}
            </button>
          );
        })}
      </div>
    </div>
  );
}

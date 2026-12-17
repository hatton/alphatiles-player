import { useEffect, useRef, useState } from "react";
import { useGame } from "../../shell/GameContext";
import { ImageBox, TextBox, useStage } from "../../shell/Stage";
import cardBack from "./cardBack.png";
import {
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

/** Mexico: memory game. Every word is a text card and a picture card; the player pairs them. */
export default function Mexico() {
  const { roundNumber } = useGame();
  return <MexicoBoard key={roundNumber} />;
}

function MexicoBoard() {
  const game = useGame();
  const stage = useStage();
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

  return (
    <>
      {cards.map((card, i) => {
        const x = 0.01 + (i % 4) * (0.745 / 3);
        const y = 0.08 + Math.floor(i / 4) * 0.168;
        const box = stage.square(x, y, x + 0.235, y + 0.158);
        const faceUp = card.state !== "UNSELECTED";
        const paired = card.state === "PAIRED";
        const word = game.lang.wordByLWC.get(card.wordInLWC);
        const common = {
          disabled: inputLocked || game.busy || faceUp,
          onClick: () => flip(i),
          "data-testid": "card",
          "data-state": card.state,
          "data-word": faceUp ? card.wordInLWC : undefined,
          "data-kind": faceUp ? card.kind : undefined,
        };
        if (paired || (faceUp && card.kind === "TEXT")) {
          const text = stripInstructionCharacters(card.wordInLOP);
          return <TextBox key={i} box={box} text={text} pad={3} style={{ color: paired ? pairColor(game.colors, cards.findIndex((c) => c.wordInLWC === card.wordInLWC)) : "#000" }} {...common} />;
        }
        return <ImageBox key={i} box={box} src={faceUp && word ? game.wordImageUrl(word) : cardBack} stretch {...common} />;
      })}
    </>
  );
}

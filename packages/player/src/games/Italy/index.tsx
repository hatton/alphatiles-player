import { useEffect, useRef, useState } from "react";
import { stripInstructionCharacters } from "../../model";
import { useGame } from "../../shell/GameContext";
import { ImageBox, TextBox, useStage } from "../../shell/Stage";
import beanImg from "./images/zz_bean.png";
import loteriaBeanImg from "./images/zz_bean_loteria.png";
import wordAudioImg from "./images/zz_click_for_word_audio.png";
import nextWordImg from "./images/zz_forward_green.png";
import nextWordInactiveImg from "../../assets/ui/zz_forward_inactive.png";
import { CARDS_ON_BOARD, deal, deckSize, findLoteria, isRightCard } from "./italyLogic";

/** Italy: lotería. Words are called out; the player puts a bean on each that is on the board, to fill a line. */
export default function Italy() {
  const { roundNumber } = useGame();
  return <ItalyRound key={roundNumber} />;
}

const noBeans = () => Array.from({ length: CARDS_ON_BOARD }, () => false);

function ItalyRound() {
  const game = useGame();
  const stage = useStage();
  const { lang } = game;
  const newDeal = () => deal(game.cumulativeStageBasedWordList, deckSize(lang));
  const [cards, setCards] = useState(newDeal);
  const [called, setCalled] = useState(0);
  const [beans, setBeans] = useState<boolean[]>(noBeans);
  const loteria = findLoteria(beans);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    if (cards) void game.playWord(cards.deck[0]);
    else game.exit();
    return () => void (mounted.current = false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!cards) return null;
  const word = cards.deck[called];

  /** Calls the next word after `sound`; when the deck is used up, deals a new board and calls its first. */
  const callNext = (sound?: () => Promise<void>) => {
    let next = cards.deck[called + 1];
    let first = sound;
    if (next) {
      setCalled(called + 1);
    } else {
      const dealt = newDeal()!;
      setCards(dealt);
      setCalled(0);
      setBeans(noBeans());
      next = dealt.deck[0];
      first = game.playIncorrect;
    }
    void (async () => {
      await first?.();
      if (mounted.current) await game.playWord(next);
    })();
  };

  const choose = (card: number) => {
    const right = isRightCard(cards.board, beans, card, word);
    game.reportAnswer(right);
    if (!right) {
      void game.playIncorrect();
      return;
    }
    const next = beans.with(card, true);
    setBeans(next);
    if (findLoteria(next)) {
      game.updatePointsAndTrackers(4);
      game.winRound();
      void game.playCorrectSoundThenWord(word, true);
    } else {
      callNext(game.playCorrect);
    }
  };

  const locked = game.busy || !!loteria;
  const mirrored = stage.rtl;
  // Each button is 100dp wide; the second stands in the middle of the room that the first leaves.
  const width = stage.dp(100) / stage.width;
  const nextStart = (0.5 + width / 2 + 0.99) / 2 - width / 2;

  return (
    <>
      <ImageBox
        box={stage.box(0.5 - width / 2, 0.08, 0.5 + width / 2, 0.21)}
        src={wordAudioImg}
        pad={2}
        mirrored={mirrored}
        disabled={game.busy}
        onClick={() => game.playWord(word)}
        aria-label="Hear the word again"
        data-testid="hear-word"
        data-word={word.wordInLWC}
      />
      {!loteria && (
        <ImageBox
          box={stage.box(nextStart, 0.08, nextStart + width, 0.21)}
          src={locked && lang.changeArrowColor ? nextWordInactiveImg : nextWordImg}
          pad={2}
          mirrored={mirrored}
          disabled={locked}
          onClick={() => callNext()}
          aria-label="Next word"
          data-testid="next-word"
        />
      )}
      {cards.board.map((w, i) => {
        const start = [0.01, 0.26, 0.5, 0.74][i % 4];
        const end = [0.26, 0.5, 0.74, 0.99][i % 4];
        const top = 0.23 + Math.floor(i / 4) * 0.17;
        const picture = game.challengeLevel === 2 ? undefined : (game.imageUrl(w.wordInLWC + "2") ?? game.wordImageUrl(w));
        const image = beans[i] ? (loteria?.includes(i) ? loteriaBeanImg : beanImg) : picture;
        const text = stripInstructionCharacters(w.wordInLOP);
        return (
          <TextBox
            key={i}
            box={stage.box(start, top, end, top + 0.17)}
            text={text}
            max={25}
            pad={1}
            align="bottom"
            picture={image && <img src={image} alt="" style={{ height: 0.12 * stage.height, padding: stage.dp(8) }} />}
            style={{ color: beans[i] ? "#000" : game.colors[i % 5] }}
            disabled={locked}
            onClick={() => choose(i)}
            data-testid="card"
            data-word={w.wordInLWC}
            data-bean={beans[i]}
            data-loteria={loteria?.includes(i) ?? false}
          />
        );
      })}
    </>
  );
}

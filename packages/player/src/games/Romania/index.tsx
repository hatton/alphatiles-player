import { useEffect, useState } from "react";
import backwardImg from "../../assets/ui/zz_backward.png";
import backwardInactiveImg from "../../assets/ui/zz_backward_inactive.png";
import forwardImg from "../../assets/ui/zz_forward.png";
import forwardInactiveImg from "../../assets/ui/zz_forward_inactive.png";
import { useGame } from "../../shell/GameContext";
import { ImageBox, TextBox, useStage } from "../../shell/Stage";
import backwardWhiteImg from "./images/zz_backward_white.png";
import forwardWhiteImg from "./images/zz_forward_white.png";
import { alphabetStops, highlightTile, startsWithTile, stopColor, wrap } from "./romaniaLogic";

/** Romania: an alphabet book. The player walks through the tiles and, for each, through its words. */
export default function Romania() {
  const game = useGame();
  const stage = useStage();
  const { lang } = game;
  const [stops] = useState(() => alphabetStops(lang, game.cumulativeStageBasedTileList));
  const [view, setView] = useState({ stop: 0, word: 0 });
  const stop = stops[view.stop];
  const word = stop?.words[view.word];

  // `view` is a new object at each move, so the word is heard again even when there is only one.
  useEffect(() => {
    if (word) void game.playWord(word);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view]);

  if (!stop || !word) return <div className="at-message">This language has no example words for its tiles.</div>;

  const color = stopColor(lang, stop.tile);
  const segments = highlightTile(lang, word, stop.tile);
  const goToTile = (step: number) => setView({ stop: wrap(view.stop, step, stops.length), word: 0 });
  const goToWord = (step: number) => setView({ stop: view.stop, word: wrap(view.word, step, stop.words.length) });
  const inactive = game.busy && lang.changeArrowColor;
  const mirrored = stage.rtl;

  return (
    <>
      <TextBox
        box={stage.box(0.19, 0.06, 0.81, 0.38)}
        text={stop.tile.text}
        min={20}
        max={120}
        pad={0}
        style={{ background: color, color: "#fff" }}
        disabled={game.busy}
        onClick={() => game.playTile(stop.tile)}
        data-testid="tile"
      />
      <TextBox
        box={stage.box(0.19, 0.06, 0.81, 0.12)}
        text={`${view.word + 1} / ${stop.words.length}`}
        min={15}
        max={40}
        pad={0}
        style={{ color: "#fff", borderBottom: `${stage.dp(1)}px solid #fff`, boxSizing: "border-box" }}
        data-testid="word-count"
      />
      <ImageBox
        box={stage.square(0.19, 0.07, 0.38, 0.11)}
        src={backwardWhiteImg}
        mirrored={mirrored}
        onClick={() => goToWord(-1)}
        aria-label="Previous word"
        data-testid="previous-word"
      />
      <ImageBox
        box={stage.square(0.62, 0.07, 0.81, 0.11)}
        src={forwardWhiteImg}
        mirrored={mirrored}
        onClick={() => goToWord(1)}
        aria-label="Next word"
        data-testid="next-word"
      />
      <ImageBox
        box={stage.box(0.01, 0.135, 0.19, 0.315, { end: 5 })}
        src={inactive ? backwardInactiveImg : backwardImg}
        mirrored={mirrored}
        disabled={game.busy}
        onClick={() => goToTile(-1)}
        aria-label="Previous letter"
        data-testid="previous-tile"
      />
      <ImageBox
        box={stage.box(0.81, 0.135, 0.99, 0.315, { start: 5 })}
        src={inactive ? forwardInactiveImg : forwardImg}
        mirrored={mirrored}
        disabled={game.busy}
        onClick={() => goToTile(1)}
        aria-label="Next letter"
        data-testid="next-tile"
      />
      <ImageBox
        box={stage.square(0.19, 0.4, 0.81, 0.73)}
        src={game.wordImageUrl(word)}
        alt={word.wordInLWC}
        disabled={game.busy}
        onClick={() => game.playWord(word)}
        data-testid="word-image"
      />
      <TextBox
        box={stage.box(0.01, 0.75, 0.99, 0.88)}
        text={segments.map((s) => s.text).join("")}
        pad={7}
        style={{ background: startsWithTile(lang, stop, word) ? color : "#A9A9A9", color: "#fff" }}
        data-testid="word-text"
      >
        {segments.map((s, i) => (
          <span key={i} style={s.highlighted ? { color: "#ff0", fontWeight: 700 } : undefined}>
            {s.text}
          </span>
        ))}
      </TextBox>
    </>
  );
}

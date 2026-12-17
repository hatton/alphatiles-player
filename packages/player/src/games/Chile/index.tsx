import { useEffect, useRef, useState } from "react";
import completeImg from "../../assets/ui/zz_complete.png";
import { shuffle } from "../../model";
import { BottomButton, BottomRow } from "../../shell/BottomRow";
import { useGame } from "../../shell/GameContext";
import { TextBox, useStage } from "../../shell/Stage";
import { keyMarks, markGuess, outcome, prepareChile, type ChileData, type Mark } from "./chileLogic";
import deleteImg from "./images/zz_deletetext.png";
import "./chile.css";

/** Chile: the player guesses a secret word; colors tell which tiles are right, misplaced or absent. */
export default function Chile() {
  const { lang, challengeLevel, roundNumber } = useGame();
  const [data] = useState(() => {
    const prepared = prepareChile(lang, challengeLevel);
    return { ...prepared, fontScale: fontScale(prepared.keys) };
  });
  // Every word is the secret once before any comes again.
  const remaining = useRef<string[][]>([]);
  if (data.words.length === 0) return <div className="at-message">No word of this language has the length that this game needs.</div>;
  const nextSecret = () => {
    if (remaining.current.length === 0) remaining.current = shuffle(data.words);
    return remaining.current.pop()!;
  };
  return <ChileRound key={roundNumber} data={data} nextSecret={nextSecret} />;
}

/**
 * Util.getMinFontSize: the font size, for a cell one unit wide, with which the widest key fits;
 * at most one half. It measures in the system's font, not the language's.
 */
function fontScale(keys: string[]): number {
  const context = document.createElement("canvas").getContext("2d")!;
  context.font = "100px Roboto, sans-serif";
  return Math.min(0.5, ...keys.map((k) => 100 / context.measureText(k).width));
}

function ChileRound({ data, nextSecret }: { data: ChileData & { fontScale: number }; nextSecret(): string[] }) {
  const game = useGame();
  const stage = useStage();
  const { colors } = game;
  const guessBox = useRef<HTMLDivElement>(null);
  const [secret] = useState(nextSecret);
  const [guesses, setGuesses] = useState<string[][]>([]);
  const [typed, setTyped] = useState<string[]>([]);
  const state = outcome(guesses, secret, data.guesses);
  const playing = state === "playing";
  const full = typed.length === secret.length;
  const keyStates = keyMarks(guesses, secret);
  const markColor: Record<Mark, string> = { right: colors[3], elsewhere: colors[1], absent: colors[8] };

  const submit = () => {
    if (!full) return;
    const next = [...guesses, typed];
    setGuesses(next);
    setTyped([]);
    const result = outcome(next, secret, data.guesses);
    if (result === "playing") return;
    game.reportAnswer(result === "won");
    if (result === "won") {
      game.updatePointsAndTrackers(1);
      void game.playCorrect();
    } else {
      void game.playIncorrect();
    }
    // The arrow leads to the next word after a loss too.
    game.winRound();
  };

  // The row being typed, or at the end of a lost round the answer, scrolls into view.
  const currentRow = state === "lost" ? data.guesses : guesses.length;
  const isTyping = typed.length > 0;
  useEffect(() => {
    const row = guessBox.current?.children[currentRow];
    if (state === "lost" || isTyping) row?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [state, isTyping, currentRow]);

  const { width, height, dp } = stage;
  const cell = (key: number | string, size: number, text: string, background: string, color = "#fff", mark?: Mark, press?: { disabled: boolean; onClick(): void }) => {
    const inner = size - dp(4);
    const unit = stage.measure(text, false);
    const fontSize = size * data.fontScale;
    const line = (unit.above + unit.below) * fontSize;
    const props = { className: "chile-cell", style: { width: inner, height: inner, margin: dp(2), background }, "data-mark": mark };
    // The text stands at the top of its cell, as in the app.
    const content = <TextBox box={{ left: 0, top: 0, width: inner, height: line, position: "absolute" }} text={text} size={fontSize / dp(1)} pad={0} style={{ color }} />;
    return press ? (
      <button key={key} {...props} {...press} data-testid="key">
        {content}
      </button>
    ) : (
      <div key={key} {...props} data-testid="cell">
        {content}
      </div>
    );
  };

  const inner = width - dp(20);
  const keySize = inner / data.keyboardWidth;
  const keyboardHeight = Math.min(0.43 * height, Math.ceil(data.keys.length / data.keyboardWidth) * keySize + dp(20));
  const keyboardTop = 0.5 * height + (0.43 * height - keyboardHeight) / 2;
  const guessTop = 0.06 * height + dp(10);

  return (
    <>
      <div className="chile-scroll" ref={guessBox} style={{ left: dp(10), width: inner, top: guessTop, height: keyboardTop - dp(10) - guessTop }}>
        {Array.from({ length: data.guesses }, (_, r) => {
          const guess = guesses[r];
          const marks = guess && markGuess(guess, secret);
          const shown = guess ?? (r === guesses.length ? typed : []);
          return (
            <div key={r} className="chile-row" data-testid="guess">
              {secret.map((_, i) => cell(i, inner / secret.length, shown[i] ?? "", marks ? markColor[marks[i]] : colors[6], "#fff", marks?.[i]))}
            </div>
          );
        })}
        {state === "lost" && (
          <div className="chile-row" data-testid="answer">
            {secret.map((t, i) => cell(i, inner / secret.length, t, colors[3], colors[5]))}
          </div>
        )}
      </div>
      <div className="chile-scroll chile-keys" style={{ left: dp(10), width: inner, top: keyboardTop + dp(10), height: keyboardHeight - dp(20) }}>
        {data.keys.map((key) => {
          const mark = keyStates.get(key);
          return cell(key, keySize, key, mark ? markColor[mark] : colors[0], "#fff", mark, { disabled: !playing || full, onClick: () => setTyped([...typed, key]) });
        })}
      </div>
      <BottomRow
        end={
          <BottomButton
            img={deleteImg}
            label="Delete"
            testId="delete"
            mirrored={stage.rtl}
            disabled={!playing || typed.length === 0}
            onClick={() => setTyped(typed.slice(0, -1))}
          />
        }
        advance={
          playing && (
            <button className="at-icon" disabled={!full} onClick={submit} aria-label="Check the word" data-testid="check">
              <img src={completeImg} alt="" />
            </button>
          )
        }
      />
    </>
  );
}

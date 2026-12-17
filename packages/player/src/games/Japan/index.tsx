import { useState } from "react";
import { stripInstructionCharacters } from "../../model";
import { useGame } from "../../shell/GameContext";
import { ImageBox, TextBox, useStage, type Box } from "../../shell/Stage";
import chainImg from "./images/zz_chain_button.png";
import { finishedTiles, isSolved, join, makeJapanRound, maxTiles, separate } from "./japanLogic";

const GREEN = "#4CAF50";

/** The gray that the app's theme gives a text whose layout names no color. */
const DEFAULT_TEXT_COLOR = "rgb(0 0 0 / 54%)";

/** Japan: the player joins the tiles of a word into its syllables. */
export default function Japan() {
  const { roundNumber } = useGame();
  return <JapanRound key={roundNumber} />;
}

function JapanRound() {
  const game = useGame();
  const stage = useStage();
  const [round] = useState(() => makeJapanRound(game.lang, game.chooseWord, game.challengeLevel));
  const [links, setLinks] = useState<boolean[]>(() => round?.breaks.map(() => true) ?? []);
  // Nothing is checked, and so nothing turns green, before the player's first press.
  const [started, setStarted] = useState(false);

  if (!round) return <div className="at-message">No word of this language fits this level.</div>;

  const { tiles, breaks, word } = round;
  const won = started && isSolved(links, breaks);
  const finished = started ? finishedTiles(links, breaks) : tiles.map(() => false);

  const change = (next: boolean[]) => {
    setLinks(next);
    setStarted(true);
    if (isSolved(next, breaks)) {
      game.reportAnswer(true);
      game.updatePointsAndTrackers(1);
      game.winRound();
      void game.playCorrectSoundThenWord(word);
    }
  };

  // Each group holds the tiles that are joined so far.
  const groups: number[][] = [];
  tiles.forEach((_, i) => {
    if (i > 0 && !links[i - 1]) groups.at(-1)!.push(i);
    else groups.push([i]);
  });

  const { pictureBox, textBox, tileBoxes, linkBoxes } = stage.landscape ? landscapePlaces() : portraitPlaces();
  const text = stripInstructionCharacters(word.wordInLOP);
  const hearWord = { disabled: game.busy, onClick: () => game.playWord(word) };
  return (
    <>
      <ImageBox box={pictureBox} src={game.wordImageUrl(word)} alt={word.wordInLWC} data-testid="word-image" {...hearWord} />
      <TextBox box={textBox} text={text} min={20} pad={0} style={{ color: DEFAULT_TEXT_COLOR }} data-testid="word-text" {...hearWord} />
      {tiles.map((tile, i) => (
        <TextBox
          key={i}
          box={tileBoxes[i]}
          text={tile.text}
          min={game.challengeLevel === 1 ? 20 : 12}
          style={{ background: finished[i] || won ? GREEN : game.colors[(i * 2) % 5], color: "#fff" }}
          disabled={game.busy || won || finished[i] || (links[i] !== false && links[i - 1] !== false)}
          onClick={() => change(separate(links, i))}
          data-testid="tile"
          data-finished={finished[i]}
        />
      ))}
      {links.map(
        (apart, i) =>
          apart && (
            <ImageBox
              key={i}
              box={linkBoxes[i]}
              src={chainImg}
              stretch
              style={{ rotate: "90deg" }}
              disabled={game.busy || won || (breaks[i] && (finished[i] || finished[i + 1]))}
              onClick={() => change(join(links, i))}
              aria-label="Join"
              data-testid="link"
              data-index={i}
              data-break={breaks[i]}
            />
          ),
      )}
    </>
  );

  /** japan_7 and japan_12: one line of squares, which has room for the level's longest word and grows as tiles join. */
  function landscapePlaces() {
    const { width, height, dp, box } = stage;
    const side = 0.34 * height - dp(32);
    const gap = (0.99 * width - side - dp(365)) / 3;
    const pictureStart = 0.01 + gap / width;
    const textStart = 1 - (gap + dp(365)) / width;
    const step = 0.98 / (2 * maxTiles(game.challengeLevel) - 1 - links.filter((l) => !l).length);
    const tileBoxes: Box[] = [];
    const linkBoxes: Box[] = [];
    let x = 0.01;
    tiles.forEach((_, i) => {
      tileBoxes.push(stage.square(x, 0.45, x + step, 0.89));
      x += step;
      linkBoxes.push(stage.square(x, 0.45, x + step, 0.89));
      if (links[i]) x += step;
    });
    return {
      pictureBox: box(pictureStart, 0.11, pictureStart + side / width, 0.45, { top: 16, bottom: 16 }),
      textBox: box(textStart, 0.11, textStart + dp(365) / width, 0.45),
      tileBoxes,
      linkBoxes,
    };
  }

  /**
   * The app has no upright layout. This one keeps the squares large enough to press by breaking
   * them into lines, never inside a group that fits a line.
   */
  function portraitPlaces() {
    const { width, box, dp } = stage;
    const side = Math.min(dp(60), (0.98 * width) / Math.max(...groups.map((g) => g.length)));
    const link = dp(40);
    const tileBoxes: Box[] = [];
    const linkBoxes: Box[] = [];
    const lines: { groups: number[][]; width: number }[] = [];
    for (const group of groups) {
      const own = group.length * side + (group.at(-1)! < links.length ? link : 0);
      const line = lines.at(-1);
      if (line && line.width + own <= 0.98 * width) {
        line.groups.push(group);
        line.width += own;
      } else lines.push({ groups: [group], width: own });
    }
    const lineHeight = side + dp(16);
    const place = (x: number, size: number, l: number) => {
      const top = 0.69 * stage.height + (l - lines.length / 2) * lineHeight + (lineHeight - size) / 2;
      return box(x / width, top / stage.height, (x + size) / width, (top + size) / stage.height);
    };
    lines.forEach((line, l) => {
      let x = (width - line.width) / 2;
      for (const i of line.groups.flat()) {
        tileBoxes[i] = place(x, side, l);
        x += side;
        if (links[i]) {
          linkBoxes[i] = place(x, link, l);
          x += link;
        }
      }
    });
    return { pictureBox: stage.square(0.01, 0.08, 0.99, 0.35), textBox: box(0.01, 0.36, 0.99, 0.48), tileBoxes, linkBoxes };
  }
}

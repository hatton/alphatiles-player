import { useEffect, useRef, useState } from "react";
import { tileTypeColor, type Word } from "../../model";
import { PageArrows } from "../../shell/BottomRow";
import { useGame } from "../../shell/GameContext";
import { ImageBox, TextBox, useStage } from "../../shell/Stage";
import { PAUSE_MS, REVEAL_MS, chartPages, wordForTile } from "./iraqLogic";

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Iraq: a sound chart in which a pressed tile says its sound and then turns into a word that uses it. */
export default function Iraq() {
  const game = useGame();
  const stage = useStage();
  const { lang } = game;
  const [pages] = useState(() => chartPages(lang, game.cumulativeStageBasedTileList));
  const [page, setPage] = useState(0);
  const [active, setActive] = useState<number | undefined>();
  const [revealed, setRevealed] = useState<{ word?: Word } | undefined>();
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => void (mounted.current = false);
  }, []);

  const press = async (index: number) => {
    const tile = pages[page][index];
    setActive(index);
    await game.playTile(tile);
    await wait(PAUSE_MS);
    if (!mounted.current) return;
    const word = wordForTile(lang, tile, game.challengeLevel);
    setRevealed({ word });
    if (word) void game.playWord(word);
    await wait(REVEAL_MS);
    if (!mounted.current) return;
    setRevealed(undefined);
    setActive(undefined);
  };

  const locked = active !== undefined || game.busy;
  return (
    <>
      {pages[page].map((tile, i) => {
        const color = tileTypeColor(lang, tile);
        const shown = i === active ? revealed : undefined;
        const x = (i % 5) * 0.202;
        const y = 0.01 + Math.floor(i / 5) * 0.13;
        const box = stage.box(x, y, i % 5 === 4 ? 0.99 : x + 0.192, y + 0.12);
        if (shown?.word) {
          const { wordInLWC } = shown.word;
          return <ImageBox key={i} box={box} src={game.wordImageUrl(shown.word)} alt={wordInLWC} disabled data-testid="tile" data-word={wordInLWC} />;
        }
        return (
          <TextBox
            key={i}
            box={box}
            text={tile.text}
            bold
            style={shown ? { background: "#FFFFFF", color } : { background: color, color: "#FFFFFF" }}
            disabled={locked}
            onClick={() => void press(i)}
            data-testid="tile"
          />
        );
      })}
      <PageArrows page={page} pageCount={pages.length} onPage={setPage} disabled={locked} />
    </>
  );
}

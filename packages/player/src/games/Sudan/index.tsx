import { useState } from "react";
import { tileTypeColor } from "../../model";
import { PageArrows } from "../../shell/BottomRow";
import { useGame } from "../../shell/GameContext";
import { ImageBox, TextBox, useStage } from "../../shell/Stage";
import { syllablePages, tilePages } from "./sudanPages";

/** Sudan: a sound chart. The player presses a tile (or syllable) to hear it. */
export default function Sudan() {
  const game = useGame();
  const stage = useStage();
  const { lang } = game;
  const syllables = game.syllableGame === "S";
  const [pages] = useState(() =>
    syllables
      ? syllablePages(lang).map((page) =>
          page.map((s) => ({ text: s.text, color: lang.colors[parseInt(s.color, 10)], play: lang.hasSyllableAudio ? () => game.playSyllable(s) : undefined })),
        )
      : tilePages(lang, game.cumulativeStageBasedTileList).map((page) =>
          page.map((t) => ({ text: t.text, color: tileTypeColor(lang, t), play: () => game.playTile(t) })),
        ),
  );
  const [page, setPage] = useState(0);
  const pieceBox = (i: number) => {
    if (syllables) {
      const x = (i % 5) * 0.202;
      const y = 0.01 + Math.floor(i / 5) * 0.13;
      return stage.box(x, y, i % 5 === 4 ? 0.99 : x + 0.192, y + 0.12);
    }
    const x = 0.01 + (i % 7) * 0.14143;
    const y = 0.03 + Math.floor(i / 7) * 0.1;
    return stage.box(x, y, x + 0.13142, y + 0.08);
  };

  return (
    <>
      {pages[page].map((piece, i) => (
        <TextBox
          key={i}
          box={pieceBox(i)}
          text={piece.text}
          bold
          style={{ background: piece.color, color: "#fff" }}
          disabled={game.busy || !piece.play}
          onClick={() => piece.play?.()}
          data-testid="piece"
        />
      ))}
      <PageArrows page={page} pageCount={pages.length} onPage={setPage} tint="#FF00FF" />
    </>
  );
}

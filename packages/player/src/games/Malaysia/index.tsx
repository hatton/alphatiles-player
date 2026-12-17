import { Fragment, useState } from "react";
import { PageArrows } from "../../shell/BottomRow";
import { useGame } from "../../shell/GameContext";
import { ImageBox, TextBox, useStage } from "../../shell/Stage";
import { rowColorIndex, wordPages } from "./malaysiaPages";

/** Malaysia: a picture dictionary. The player presses a word or its picture to hear it. */
export default function Malaysia() {
  const game = useGame();
  const stage = useStage();
  const [pages] = useState(() => wordPages(game.lang, game.stage));
  const [page, setPage] = useState(0);

  // The picture is a square between the row's guidelines, less a margin of 9dp at its top and start.
  const side = 0.08 * stage.height - stage.dp(9);
  const pictureStart = 0.01 + stage.dp(9) / stage.width;
  const pictureEnd = pictureStart + side / stage.width;

  return (
    <>
      {pages[page].map((word, i) => {
        const top = 0.01 + i * 0.08;
        const press = { disabled: game.busy, onClick: () => game.playWord(word) };
        return (
          <Fragment key={word.wordInLWC}>
            <ImageBox box={stage.box(pictureStart, top, pictureEnd, top + 0.08, { top: 9 })} src={game.wordImageUrl(word)} alt={word.wordInLWC} stretch {...press} />
            <TextBox
              box={stage.box(pictureEnd, top, 0.99, top + 0.08, { top: 9, start: 9, end: 9 })}
              text={game.wordText(word)}
              style={{ background: game.colors[rowColorIndex(i)], color: "#fff" }}
              data-testid="word"
              {...press}
            />
          </Fragment>
        );
      })}
      <PageArrows page={page} pageCount={pages.length} onPage={setPage} />
    </>
  );
}

import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import backwardImg from "../assets/ui/zz_backward.png";
import forwardImg from "../assets/ui/zz_forward.png";
import { useGame } from "./GameContext";

/** A button of the bottom row, in a column of its own. */
export function BottomButton(props: { img: string; label: string; testId: string; onClick(): void; disabled?: boolean; hidden?: boolean; mirrored?: boolean; tint?: string }) {
  const { img, tint } = props;
  const mask = `url(${img}) center / contain no-repeat`;
  return (
    <div className="at-cell">
      <button
        className="at-icon"
        style={{ visibility: props.hidden ? "hidden" : undefined }}
        disabled={props.disabled}
        onClick={props.onClick}
        aria-label={props.label}
        data-testid={props.testId}
      >
        {tint ? (
          <span className={`at-tinted${props.mirrored ? " at-mirror" : ""}`} style={{ background: tint, mask }} />
        ) : (
          <img src={img} alt="" className={props.mirrored ? "at-mirror" : undefined} />
        )}
      </button>
    </div>
  );
}

/**
 * Puts a game's own buttons in the shell's bottom row: `start` before the home button, `end` after
 * the instructions button, and `advance` in place of the advance arrow. `start` and `end` hold
 * BottomButtons, which take a column each; `advance` holds a plain button of class `at-icon`.
 */
export function BottomRow({ start, end, advance }: { start?: ReactNode; end?: ReactNode; advance?: ReactNode }) {
  const { bottomRowSlots } = useGame();
  return (
    <>
      {bottomRowSlots.start && createPortal(start, bottomRowSlots.start)}
      {bottomRowSlots.end && createPortal(end, bottomRowSlots.end)}
      {bottomRowSlots.advance && createPortal(advance, bottomRowSlots.advance)}
    </>
  );
}

interface PageArrowsProps {
  page: number;
  pageCount: number;
  onPage(page: number): void;
  disabled?: boolean;
  /** A color to paint the arrows with, in place of their own. */
  tint?: string;
}

/** The backward and forward arrows of a game that shows a list in pages. An arrow that leads nowhere is hidden. */
export function PageArrows({ page, pageCount, onPage, disabled, tint }: PageArrowsProps) {
  const mirrored = useGame().lang.scriptDirection === "RTL";
  const common = { disabled, mirrored, tint };
  return (
    <BottomRow
      start={<BottomButton {...common} img={backwardImg} label="Previous page" testId="page-back" hidden={page === 0} onClick={() => onPage(page - 1)} />}
      end={<BottomButton {...common} img={forwardImg} label="Next page" testId="page-forward" hidden={page >= pageCount - 1} onClick={() => onPage(page + 1)} />}
    />
  );
}

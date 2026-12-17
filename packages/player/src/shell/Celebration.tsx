import celebrationImg from "../assets/ui/zz_celebration.png";
import homeImg from "../assets/ui/zz_games_home.png";
import { ImageBox, useStage } from "./Stage";

const PICTURE_DP = { width: 368, height: 526 };
const HOME_DP = 102;

/** The screen that covers the game after twelve trackers. */
export function Celebration({ onHome }: { onHome(): void }) {
  const stage = useStage();
  const { width, height, dp } = stage;
  // On a stage lower than the app's, the picture shrinks so that the home button keeps its room.
  const scale = Math.min(1, (0.78 * height) / dp(PICTURE_DP.height + 4));
  const w = dp(PICTURE_DP.width) * scale;
  const h = dp(PICTURE_DP.height) * scale;
  const top = 0.11 * height + (0.78 * height - dp(4) - h) / 2;
  const left = (width - w) * (stage.rtl ? 1 - 0.488 : 0.488);
  const below = top + h;
  const home = dp(HOME_DP) * scale;
  // As in the app, the button stands in the middle of its room even when that is lower than the button.
  const homeTop = (below + height - dp(16) - home) / 2;
  return (
    <div className="at-celebration" data-testid="celebration">
      <img src={celebrationImg} alt="" style={{ position: "absolute", left, top, width: w, height: h, objectFit: "contain" }} />
      <ImageBox box={{ position: "absolute", left: (width - home) / 2, top: homeTop, width: home, height: home }} src={homeImg} onClick={onHome} aria-label="Games menu" data-testid="celebration-home" />
    </div>
  );
}

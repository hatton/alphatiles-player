import { useCallback, useEffect, useMemo, useRef, useState, type ComponentType } from "react";
import type { Bundle } from "../bundle/loadBundle";
import {
  chooseWord,
  combineTilesToMakeWord,
  parseWordIntoTiles,
  stageLists,
  standardizedWordText,
  type LanguageModel,
  type Tile,
} from "../model";
import { AudioSequencer } from "./audio";
import { GameContext, type GameApi } from "./GameContext";
import { Celebration } from "./Celebration";
import { usePressFeedback } from "./pressFeedback";
import { StageProvider, TextBox, useStage } from "./Stage";
import { afterTrackerFilled } from "./twelveTrackers";
import { postToHost, type GameParams } from "./messaging";
import completeImg from "../assets/ui/zz_complete.png";
import incompleteImg from "../assets/ui/zz_incomplete.png";
import forwardImg from "../assets/ui/zz_forward.png";
import forwardInactiveImg from "../assets/ui/zz_forward_inactive.png";
import homeImg from "../assets/ui/zz_games_home.png";
import instructionsImg from "../assets/ui/zz_instructions.png";
import noImageImg from "../assets/ui/zz_no_image_found.png";
import correctMp3 from "../assets/sounds/zz_correct.mp3";
import correctFinalMp3 from "../assets/sounds/zz_correct_final.mp3";
import incorrectMp3 from "../assets/sounds/zz_incorrect.mp3";

interface Props {
  bundle: Bundle;
  lang: LanguageModel;
  params: GameParams;
  /** The game's component, or undefined when the web player has no port of this country. */
  Game: ComponentType | undefined;
}

/** Games that teach without scoring. The shell gives them no top row and no advance arrow. */
const UNSCORED_GAMES = ["Romania", "Sudan", "Malaysia", "Iraq"];

/** The app keeps its buttons locked for this long after a word, tile or syllable, and after the correct sound. */
const CLIP_PAUSE_MS = 100;
const CORRECT_SOUND_PAUSE_MS = 200;

/** GameActivity.updatePointsAndTrackers: the challenge level that the chrome shows. */
export function displayedChallengeLevel(country: string, challengeLevel: number): number {
  let level = country === "Thailand" ? Math.floor(challengeLevel / 100) : challengeLevel;
  if (country === "Brazil" && challengeLevel > 3 && challengeLevel !== 7) level -= 3;
  if (country === "Georgia" && challengeLevel > 6) level -= 6;
  return level;
}

export function GameShell({ bundle, lang, params, Game }: Props) {
  const sequencer = useMemo(() => new AudioSequencer(), []);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(
    () => () => {
      sequencer.stop();
      timers.current.forEach(clearTimeout);
    },
    [sequencer],
  );
  const [celebration, setCelebration] = useState<"none" | "coming" | "showing">("none");
  const [stageElement, setStageElement] = useState<HTMLDivElement | null>(null);
  usePressFeedback(stageElement);
  const [busyCount, setBusyCount] = useState(0);
  const [points, setPoints] = useState(params.points);
  const [trackerCount, setTrackerCount] = useState(params.trackerCount);
  const [roundNumber, setRoundNumber] = useState(0);
  const [roundWon, setRoundWon] = useState(false);
  const [instructionsPlaying, setInstructionsPlaying] = useState(false);
  const [startSlot, setStartSlot] = useState<HTMLElement | null>(null);
  const [endSlot, setEndSlot] = useState<HTMLElement | null>(null);
  const [advanceSlot, setAdvanceSlot] = useState<HTMLElement | null>(null);
  const rtl = lang.scriptDirection === "RTL";
  const mirror = rtl ? "at-mirror" : undefined;
  const scored = !UNSCORED_GAMES.includes(params.country);
  const lastWords = useRef<string[]>([]);
  const progress = useRef({ points: params.points, trackerCount: params.trackerCount });

  const gameRow = lang.games[params.gameNumber - 1];
  const instructionAudio =
    gameRow && gameRow.country === params.country ? gameRow.instructionAudioName : lang.games.find((g) => g.country === params.country)?.instructionAudioName;
  const hasInstructions = !!instructionAudio && bundle.hasAudio(instructionAudio);
  const gameColor = lang.colors[params.color] ?? lang.colors[0] ?? "#9C27B0";

  useEffect(() => {
    postToHost({ type: "gameStarted", country: params.country, challengeLevel: params.challengeLevel, gameNumber: params.gameNumber });
  }, [params]);

  const api: GameApi = useMemo(() => {
    /** Plays the steps in turn while the game's buttons are locked. */
    const locked = async (...steps: (() => Promise<void>)[]) => {
      setBusyCount((n) => n + 1);
      try {
        await sequencer.sequence(steps);
      } finally {
        setBusyCount((n) => n - 1);
      }
    };
    const clip = (url: string | undefined) => () => sequencer.play(url, CLIP_PAUSE_MS);
    const correct = () => sequencer.play(correctMp3, CORRECT_SOUND_PAUSE_MS);
    const fanfare = () => sequencer.play(correctFinalMp3);
    const play = (url: string | undefined) => locked(clip(url));
    const exit = () => {
      sequencer.stop();
      timers.current.forEach(clearTimeout);
      postToHost({ type: "exit" });
    };
    const tileAudioName = (tile: Tile) => (lang.differentiatesTileTypes ? tile.audioForThisTileType : tile.audioName);
    const lists = stageLists(lang, params.stage);

    return {
      ...lists,
      lang,
      params,
      country: params.country,
      challengeLevel: params.challengeLevel,
      syllableGame: params.syllableGame,
      stage: params.stage,
      gameNumber: params.gameNumber,
      colors: lang.colors,
      gameColor,
      chooseWord: () => chooseWord(lang, params.stage, lastWords.current),
      parseWordIntoTiles: (word, stringToParse) => parseWordIntoTiles(lang, stringToParse ?? word.wordInLOP, word),
      combineTilesToMakeWord: (tiles, word, index = -1) => combineTilesToMakeWord(lang, tiles, word, index),
      wordText: (word) => standardizedWordText(lang, word),
      wordImageUrl: (word) => bundle.imageUrl(word.wordInLWC) ?? noImageImg,
      imageUrl: (name) => bundle.imageUrl(name),
      playWord: (word) => play(bundle.audioUrl(word.wordInLWC)),
      playTile: (tile) => {
        const name = tileAudioName(tile);
        return play(name && name !== "X" ? bundle.audioUrl(name) : undefined);
      },
      playSyllable: (syllable) => play(bundle.audioUrl(syllable.audioName)),
      playAudio: (name) => play(bundle.audioUrl(name)),
      playCorrect: () => locked(correct),
      playIncorrect: () => sequencer.play(incorrectMp3),
      playCorrectFinal: fanfare,
      playCorrectSoundThenWord: (word, playFinalSound = false) =>
        sequencer.sequence([
          () => locked(correct, clip(bundle.audioUrl(word.wordInLWC))),
          async () => {
            if (playFinalSound) void fanfare();
          },
        ]),
      busy: false,
      updatePointsAndTrackers: (pointsIncrease) => {
        const p = progress.current;
        p.points += pointsIncrease;
        if (pointsIncrease > 0) p.trackerCount += 1;
        setPoints(p.points);
        setTrackerCount(p.trackerCount);
        postToHost({ type: "progress", points: p.points, trackerCount: p.trackerCount, pointsDelta: pointsIncrease });
        if (pointsIncrease <= 0) return;
        if (p.trackerCount % 12 === 0) postToHost({ type: "trackersComplete", trackerCount: p.trackerCount });
        const after = afterTrackerFilled(p.trackerCount, lang.after12checkedTrackers);
        const at = (ms: number, action: () => void) => timers.current.push(setTimeout(action, ms));
        if (after.kind === "exit") at(after.exitAt, exit);
        if (after.kind === "celebrate") {
          setCelebration("coming");
          at(after.celebrateAt, () => {
            sequencer.stop();
            setCelebration("showing");
            void fanfare();
          });
          at(after.nextGameAt, () => postToHost({ type: "nextGame", gameNumber: params.gameNumber }));
        }
      },
      reportAnswer: (correct) => postToHost({ type: "answer", correct }),
      points: 0,
      trackerCount: 0,
      roundNumber: 0,
      roundWon: false,
      winRound: () => setRoundWon(true),
      nextRound: () => {
        sequencer.stop();
        setRoundWon(false);
        setRoundNumber((n) => n + 1);
      },
      exit,
      bottomRowSlots: { start: null, end: null, advance: null },
    };
  }, [bundle, lang, params, sequencer, gameColor]);

  const busy = busyCount > 0 || celebration !== "none";
  const value = useMemo(
    () => ({ ...api, busy, points, trackerCount, roundNumber, roundWon, bottomRowSlots: { start: startSlot, end: endSlot, advance: advanceSlot } }),
    [api, busy, points, trackerCount, roundNumber, roundWon, startSlot, endSlot, advanceSlot],
  );

  const toggleInstructions = async () => {
    if (instructionsPlaying) {
      sequencer.stop();
      return;
    }
    setInstructionsPlaying(true);
    await api.playAudio(instructionAudio!);
    setInstructionsPlaying(false);
  };

  const arrowBlue = roundWon || !lang.changeArrowColor;
  const advance = useCallback(() => {
    if (roundWon && !busy) api.nextRound();
  }, [roundWon, busy, api]);

  const landscape = useLandscape(params.country);

  return (
    <GameContext.Provider value={value}>
      <div className={`at-stage${landscape ? " at-landscape" : ""}`} ref={setStageElement}>
        <StageProvider bundle={bundle} rtl={rtl} landscape={landscape}>
          <main>
            {Game ? (
              <Game />
            ) : (
              <div className="at-message" data-testid="not-available">
                {params.country}: this game is not available in the web player yet.
              </div>
            )}
          </main>
          {scored && <TopRow gameNumber={params.gameNumber} level={displayedChallengeLevel(params.country, params.challengeLevel)} trackerCount={trackerCount} points={points} color={gameColor} />}
          <div className="at-bottom-row">
            <span className="at-slot" ref={setStartSlot} />
            <div className="at-cell">
              <button className="at-icon" onClick={() => api.exit()} aria-label="Games menu" data-testid="home">
                <img src={homeImg} alt="" />
              </button>
            </div>
            <div className="at-cell">
              {hasInstructions && Game && (
                <button className="at-icon" onClick={toggleInstructions} disabled={busy && !instructionsPlaying} aria-label="Instructions" data-testid="instructions">
                  <img src={instructionsImg} alt="" className={mirror} />
                </button>
              )}
            </div>
            <span className="at-slot" ref={setEndSlot} />
            {scored && (
              <div className="at-cell">
                <span className="at-slot" ref={setAdvanceSlot} />
                {Game && (
                  <button className="at-icon at-advance" onClick={advance} disabled={!roundWon || busy} aria-label="Next" data-testid="advance" data-won={roundWon}>
                    <img src={arrowBlue ? forwardImg : forwardInactiveImg} alt="" className={mirror} />
                  </button>
                )}
              </div>
            )}
          </div>
          {celebration === "showing" && <Celebration onHome={api.exit} />}
        </StageProvider>
      </div>
    </GameContext.Provider>
  );
}

/** The game number, the level, the twelve trackers and the points: seventeen equal columns, of which the first and the last box take two. */
function TopRow(props: { gameNumber: number; level: number; trackerCount: number; points: number; color: string }) {
  const { box, dp, landscape } = useStage();
  const unit = 0.98 / 17;
  const bottom = landscape ? 0.11 : 0.06;
  const cell = (from: number, to: number) => box(0.01 + from * unit, 0.01, 0.01 + to * unit, bottom);
  return (
    <>
      <TextBox box={cell(0, 2)} text={String(props.gameNumber)} bold pad={0} style={{ background: props.color, color: "#fff" }} data-testid="game-number" />
      <TextBox box={cell(2, 3)} text={String(props.level)} bold pad={0} style={{ background: "#FFD700", color: "#000" }} data-testid="challenge-level" />
      <div data-testid="trackers">
        {Array.from({ length: 12 }, (_, t) => {
          const complete = t < props.trackerCount;
          return <img key={t} className="at-tracker" style={{ ...cell(3 + t, 4 + t), padding: dp(2) }} src={complete ? completeImg : incompleteImg} alt="" data-complete={complete} />;
        })}
      </div>
      <TextBox box={cell(15, 17)} text={String(props.points)} bold pad={0} style={{ background: props.color, color: "#fff" }} data-testid="points" />
    </>
  );
}

/** Japan turns the phone on its side; the player uses that layout where the window is wider than it is high. */
function useLandscape(country: string): boolean {
  const query = "(min-aspect-ratio: 1/1)";
  const [wide, setWide] = useState(() => matchMedia(query).matches);
  useEffect(() => {
    const list = matchMedia(query);
    const onChange = () => setWide(list.matches);
    list.addEventListener("change", onChange);
    return () => list.removeEventListener("change", onChange);
  }, []);
  return wide && country === "Japan";
}

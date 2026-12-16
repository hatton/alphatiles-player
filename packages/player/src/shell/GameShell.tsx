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

/** GameActivity.updatePointsAndTrackers: the challenge level that the chrome shows. */
export function displayedChallengeLevel(country: string, challengeLevel: number): number {
  let level = country === "Thailand" ? Math.floor(challengeLevel / 100) : challengeLevel;
  if (country === "Brazil" && challengeLevel > 3 && challengeLevel !== 7) level -= 3;
  if (country === "Georgia" && challengeLevel > 6) level -= 6;
  return level;
}

export function GameShell({ bundle, lang, params, Game }: Props) {
  const sequencer = useMemo(() => new AudioSequencer(), []);
  useEffect(() => () => sequencer.stop(), [sequencer]);
  const [busyCount, setBusyCount] = useState(0);
  const [points, setPoints] = useState(params.points);
  const [trackerCount, setTrackerCount] = useState(params.trackerCount);
  const [roundNumber, setRoundNumber] = useState(0);
  const [roundWon, setRoundWon] = useState(false);
  const [instructionsPlaying, setInstructionsPlaying] = useState(false);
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
    const sequence = async (steps: () => Promise<void>) => {
      setBusyCount((n) => n + 1);
      try {
        await steps();
      } finally {
        setBusyCount((n) => n - 1);
      }
    };
    const play = (url: string | undefined) => sequence(() => sequencer.play(url));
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
      playCorrect: () => play(correctMp3),
      playIncorrect: () => play(incorrectMp3),
      playCorrectFinal: () => play(correctFinalMp3),
      playCorrectSoundThenWord: (word, playFinalSound = false) =>
        sequence(async () => {
          await sequencer.play(correctMp3);
          await sequencer.play(bundle.audioUrl(word.wordInLWC));
          if (playFinalSound) await sequencer.play(correctFinalMp3);
        }),
      busy: false,
      updatePointsAndTrackers: (pointsIncrease) => {
        const p = progress.current;
        p.points += pointsIncrease;
        if (pointsIncrease > 0) p.trackerCount += 1;
        setPoints(p.points);
        setTrackerCount(p.trackerCount);
        postToHost({ type: "progress", points: p.points, trackerCount: p.trackerCount, pointsDelta: pointsIncrease });
        if (pointsIncrease > 0 && p.trackerCount % 12 === 0) postToHost({ type: "trackersComplete", trackerCount: p.trackerCount });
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
      exit: () => {
        sequencer.stop();
        postToHost({ type: "exit" });
      },
    };
  }, [bundle, lang, params, sequencer, gameColor]);

  const busy = busyCount > 0;
  const value = useMemo(
    () => ({ ...api, busy, points, trackerCount, roundNumber, roundWon }),
    [api, busy, points, trackerCount, roundNumber, roundWon],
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

  return (
    <GameContext.Provider value={value}>
      <div className="at-top-row">
        <div className="at-box" style={{ background: gameColor }} data-testid="game-number">
          {params.gameNumber}
        </div>
        <div className="at-box at-level" data-testid="challenge-level">
          {displayedChallengeLevel(params.country, params.challengeLevel)}
        </div>
        <div className="at-trackers" data-testid="trackers">
          {Array.from({ length: 12 }, (_, t) => (
            <img key={t} src={t < trackerCount ? completeImg : incompleteImg} alt="" data-complete={t < trackerCount} />
          ))}
        </div>
        <div className="at-box at-points" style={{ background: gameColor }} data-testid="points">
          {points}
        </div>
      </div>
      <main className="at-game">
        {Game ? (
          <Game />
        ) : (
          <div className="at-message" data-testid="not-available">
            {params.country}: this game is not available in the web player yet.
          </div>
        )}
      </main>
      <div className="at-bottom-row">
        <button className="at-icon" onClick={() => api.exit()} aria-label="Games menu" data-testid="home">
          <img src={homeImg} alt="" />
        </button>
        {hasInstructions && Game ? (
          <button className="at-icon" onClick={toggleInstructions} disabled={busy && !instructionsPlaying} aria-label="Instructions" data-testid="instructions">
            <img src={instructionsImg} alt="" />
          </button>
        ) : (
          <span className="at-icon" />
        )}
        {Game ? (
          <button className="at-icon" onClick={advance} disabled={!roundWon || busy} aria-label="Next" data-testid="advance" data-won={roundWon}>
            <img src={arrowBlue ? forwardImg : forwardInactiveImg} alt="" />
          </button>
        ) : (
          <span className="at-icon" />
        )}
      </div>
    </GameContext.Provider>
  );
}

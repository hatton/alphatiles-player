export type PlayerEvent =
  | { type: "ready"; packId: string }
  | { type: "gameStarted"; country: string; challengeLevel: number; gameNumber: number }
  | { type: "answer"; correct: boolean }
  | { type: "progress"; points: number; trackerCount: number; pointsDelta: number }
  | { type: "trackersComplete"; trackerCount: number }
  | { type: "nextGame"; gameNumber: number }
  | { type: "exit" }
  | { type: "error"; message: string };

export function postToHost(event: PlayerEvent): void {
  const target = window.parent ?? window;
  target.postMessage({ source: "alphatiles-player", ...event }, "*");
}

/** The game that the player plays: the URL parameters, or the fields of a startGame message. */
export interface GameParams {
  country: string;
  challengeLevel: number;
  syllableGame: "T" | "S";
  stage: number;
  gameNumber: number;
  color: number;
  points: number;
  trackerCount: number;
}

type Source = { get(name: string): string | null | undefined };

function intOr(value: string | null | undefined, fallback: number): number {
  const n = parseInt(String(value ?? ""), 10);
  return Number.isNaN(n) ? fallback : n;
}

export function readGameParams(source: Source): GameParams | undefined {
  const country = source.get("country");
  if (!country) return undefined;
  const stage = source.get("stage");
  return {
    country,
    challengeLevel: intOr(source.get("challengeLevel"), 1),
    syllableGame: source.get("syllableGame") === "S" ? "S" : "T",
    stage: stage === "-" ? 1 : Math.min(7, Math.max(1, intOr(stage, 1))),
    gameNumber: intOr(source.get("gameNumber"), 1),
    color: intOr(source.get("color"), 0),
    points: intOr(source.get("points"), 0),
    trackerCount: intOr(source.get("trackerCount"), 0),
  };
}

/** Reads a startGame message's fields the same way as the URL parameters. */
export function gameParamsFromMessage(data: Record<string, unknown>): GameParams | undefined {
  return readGameParams({ get: (name) => (data[name] === undefined || data[name] === null ? undefined : String(data[name])) });
}

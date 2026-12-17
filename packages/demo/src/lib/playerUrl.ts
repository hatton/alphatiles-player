import type { Door } from "./doors";

export const PLAYER_PAGE = "/player/alphatiles-player.htm";

export function buildPlayerUrl(args: {
  bundleUrl: string;
  door: Door;
  points: number;
  trackerCount: number;
}): string {
  const { bundleUrl, door, points, trackerCount } = args;
  const params = new URLSearchParams({
    bundle: bundleUrl,
    country: door.country,
    challengeLevel: door.challengeLevel,
    syllableGame: door.syllableGame,
    stage: door.stage === "-" ? "1" : door.stage,
    gameNumber: String(door.number),
    color: String(door.colorIndex),
    points: String(points),
    trackerCount: String(trackerCount),
  });
  return `${PLAYER_PAGE}?${params.toString()}`;
}

export interface ProgressMessage {
  points: number;
  trackerCount: number;
}

export type PlayerMessage =
  | ({ type: "progress" } & ProgressMessage)
  | { type: "nextGame" }
  | { type: "exit" }
  | { type: "error"; message: string }
  | { type: "other" };

export function parsePlayerMessage(data: unknown): PlayerMessage | null {
  if (!data || typeof data !== "object") return null;
  const m = data as Record<string, unknown>;
  if (m.source !== "alphatiles-player") return null;
  if (m.type === "progress") {
    const points = Number(m.points);
    const trackerCount = Number(m.trackerCount);
    if (Number.isNaN(points) || Number.isNaN(trackerCount)) return null;
    return { type: "progress", points, trackerCount };
  }
  if (m.type === "nextGame") return { type: "nextGame" };
  if (m.type === "exit") return { type: "exit" };
  if (m.type === "error") return { type: "error", message: String(m.message ?? "Unknown error") };
  return { type: "other" };
}

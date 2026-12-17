import { describe, expect, it } from "vitest";
import type { Door } from "./doors";
import { buildPlayerUrl, parsePlayerMessage } from "./playerUrl";

const door: Door = {
  number: 7, country: "Brazil", challengeLevel: "2", colorIndex: 3, colorHex: "#4CAF50",
  syllableGame: "S", stage: "-", implemented: true,
};

describe("buildPlayerUrl", () => {
  const url = new URL(buildPlayerUrl({ bundleUrl: "/bundles/a b.alphatiles", door, points: 40, trackerCount: 5 }), "http://x");
  it("points at the player page", () => {
    expect(url.pathname).toBe("/player/alphatiles-player.htm");
  });
  it("passes the door's columns and the player's saved state", () => {
    expect(Object.fromEntries(url.searchParams)).toEqual({
      bundle: "/bundles/a b.alphatiles",
      country: "Brazil",
      challengeLevel: "2",
      syllableGame: "S",
      stage: "1",
      gameNumber: "7",
      color: "3",
      points: "40",
      trackerCount: "5",
    });
  });
  it("keeps a numbered stage", () => {
    const u = new URL(buildPlayerUrl({ bundleUrl: "b", door: { ...door, stage: "3" }, points: 0, trackerCount: 0 }), "http://x");
    expect(u.searchParams.get("stage")).toBe("3");
  });
});

describe("parsePlayerMessage", () => {
  it("accepts progress, nextGame, exit and error from the player", () => {
    expect(parsePlayerMessage({ source: "alphatiles-player", type: "nextGame", gameNumber: 64 })).toEqual({ type: "nextGame" });
    expect(parsePlayerMessage({ source: "alphatiles-player", type: "progress", points: 3, trackerCount: 1 })).toEqual({ type: "progress", points: 3, trackerCount: 1 });
    expect(parsePlayerMessage({ source: "alphatiles-player", type: "exit" })).toEqual({ type: "exit" });
    expect(parsePlayerMessage({ source: "alphatiles-player", type: "error", message: "bad" })).toEqual({ type: "error", message: "bad" });
  });
  it("ignores messages from other sources and malformed progress", () => {
    expect(parsePlayerMessage({ type: "exit" })).toBeNull();
    expect(parsePlayerMessage("hi")).toBeNull();
    expect(parsePlayerMessage({ source: "alphatiles-player", type: "progress", points: "x", trackerCount: 1 })).toBeNull();
  });
});

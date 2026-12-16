import { describe, expect, it } from "vitest";
import {
  defaultPlayerName, getActivePlayer, getPlayerName, getPoints, getTrackerCount,
  saveProgress, setActivePlayer, setPlayerName, type KeyValueStore,
} from "./storage";

function memoryStore(): KeyValueStore {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v) };
}

describe("progress storage", () => {
  it("starts at zero", () => {
    const s = memoryStore();
    expect(getPoints(s, "eng", 1)).toBe(0);
    expect(getTrackerCount(s, "eng", 1, 5)).toBe(0);
  });
  it("keeps points per player and trackers per player and door", () => {
    const s = memoryStore();
    saveProgress(s, "eng", 1, 5, { points: 10, trackerCount: 3 });
    saveProgress(s, "eng", 1, 6, { points: 12, trackerCount: 1 });
    saveProgress(s, "eng", 2, 5, { points: 4, trackerCount: 9 });
    expect(getPoints(s, "eng", 1)).toBe(12);
    expect(getTrackerCount(s, "eng", 1, 5)).toBe(3);
    expect(getTrackerCount(s, "eng", 1, 6)).toBe(1);
    expect(getPoints(s, "eng", 2)).toBe(4);
    expect(getTrackerCount(s, "eng", 2, 5)).toBe(9);
  });
  it("keeps languages apart", () => {
    const s = memoryStore();
    saveProgress(s, "eng", 1, 1, { points: 10, trackerCount: 2 });
    expect(getPoints(s, "tpx", 1)).toBe(0);
  });
  it("never stores negative or fractional values", () => {
    const s = memoryStore();
    saveProgress(s, "eng", 1, 1, { points: -5, trackerCount: 2.7 });
    expect(getPoints(s, "eng", 1)).toBe(0);
    expect(getTrackerCount(s, "eng", 1, 1)).toBe(2);
  });
});

describe("players", () => {
  it("remembers the active player per language, and ignores bad values", () => {
    const s = memoryStore();
    expect(getActivePlayer(s, "eng")).toBeNull();
    setActivePlayer(s, "eng", 4);
    expect(getActivePlayer(s, "eng")).toBe(4);
    expect(getActivePlayer(s, "tpx")).toBeNull();
    s.setItem("alphatiles:eng:active", "99");
    expect(getActivePlayer(s, "eng")).toBeNull();
  });
  it("names default from the names table, then from the word for player", () => {
    const names = [["Entry", "Name"], ["1", "Ana"], ["2", ""]];
    expect(defaultPlayerName(names, "Jugador", 1)).toBe("Ana");
    expect(defaultPlayerName(names, "Jugador", 2)).toBe("Jugador 2");
    expect(defaultPlayerName(undefined, "", 3)).toBe("Player 3");
  });
  it("a saved name wins over the default", () => {
    const s = memoryStore();
    expect(getPlayerName(s, "eng", 1, "Player 1")).toBe("Player 1");
    setPlayerName(s, "eng", 1, "  Zed ");
    expect(getPlayerName(s, "eng", 1, "Player 1")).toBe("Zed");
    setPlayerName(s, "eng", 1, "  ");
    expect(getPlayerName(s, "eng", 1, "Player 1")).toBe("Player 1");
  });
});

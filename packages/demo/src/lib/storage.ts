export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export const PLAYER_COUNT = 12;

const key = (...parts: (string | number)[]) => ["alphatiles", ...parts].join(":");

function readInt(store: KeyValueStore, k: string): number {
  const n = Number.parseInt(store.getItem(k) ?? "", 10);
  return Number.isNaN(n) ? 0 : n;
}

/** The player's points in all the games together. */
export function getTotalPoints(store: KeyValueStore, lang: string, player: number): number {
  return readInt(store, key(lang, "player", player, "points"));
}

/** The player's points in one game, which is what that game shows. */
export function getDoorPoints(store: KeyValueStore, lang: string, player: number, door: number): number {
  return readInt(store, key(lang, "player", player, "door", door, "points"));
}

export function getTrackerCount(store: KeyValueStore, lang: string, player: number, door: number): number {
  return readInt(store, key(lang, "player", player, "door", door, "trackers"));
}

/** Saves a game's points and trackers, and adds the points it has gained to the player's total. */
export function saveProgress(
  store: KeyValueStore,
  lang: string,
  player: number,
  door: number,
  progress: { points: number; trackerCount: number },
): void {
  const points = Math.max(0, Math.floor(progress.points));
  const total = getTotalPoints(store, lang, player) + points - getDoorPoints(store, lang, player, door);
  store.setItem(key(lang, "player", player, "points"), String(Math.max(0, total)));
  store.setItem(key(lang, "player", player, "door", door, "points"), String(points));
  store.setItem(
    key(lang, "player", player, "door", door, "trackers"),
    String(Math.max(0, Math.floor(progress.trackerCount))),
  );
}

export function getActivePlayer(store: KeyValueStore, lang: string): number | null {
  const n = readInt(store, key(lang, "active"));
  return n >= 1 && n <= PLAYER_COUNT ? n : null;
}

export function setActivePlayer(store: KeyValueStore, lang: string, player: number): void {
  store.setItem(key(lang, "active"), String(player));
}

export function getPlayerName(store: KeyValueStore, lang: string, player: number, defaultName: string): string {
  const saved = store.getItem(key(lang, "player", player, "name"));
  return saved && saved.trim() ? saved : defaultName;
}

export function setPlayerName(store: KeyValueStore, lang: string, player: number, name: string): void {
  store.setItem(key(lang, "player", player, "name"), name.trim());
}

export function defaultPlayerName(namesTable: string[][] | undefined, nameWord: string, player: number): string {
  const row = (namesTable ?? []).slice(1)[player - 1];
  const fromTable = row?.[1]?.trim();
  return fromTable || `${nameWord || "Player"} ${player}`;
}

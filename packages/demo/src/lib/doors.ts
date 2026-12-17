export type Table = string[][];

export const IMPLEMENTED_COUNTRIES = [
  "Brazil",
  "Chile",
  "China",
  "Colombia",
  "Ecuador",
  "Georgia",
  "Iraq",
  "Italy",
  "Japan",
  "Malaysia",
  "Mexico",
  "Myanmar",
  "Peru",
  "Romania",
  "Sudan",
  "Thailand",
  "UnitedStates",
];
const ALWAYS_IN_PROCESS = ["Romania", "Sudan", "Malaysia", "Iraq"];
export const TRACKERS_FOR_MASTERY = 12;
export const DOORS_PER_PAGE = 33;

export type DoorStyle = "notStarted" | "inProcess" | "mastery";

export interface Door {
  number: number;
  country: string;
  challengeLevel: string;
  colorIndex: number;
  colorHex: string;
  syllableGame: string;
  stage: string;
  implemented: boolean;
}

export function parseColors(table: Table | undefined): string[] {
  const colors: string[] = [];
  for (const row of (table ?? []).slice(1)) {
    const index = Number.parseInt(row[0] ?? "", 10);
    if (Number.isNaN(index)) continue;
    colors[index] = row[2] ?? "#888888";
  }
  return colors;
}

export function parseDoors(games: Table | undefined, colors: string[]): Door[] {
  const doors: Door[] = [];
  for (const row of (games ?? []).slice(1)) {
    const country = (row[1] ?? "").trim();
    if (!country) continue;
    const colorIndex = Number.parseInt(row[3] ?? "0", 10) || 0;
    doors.push({
      number: doors.length + 1,
      country,
      challengeLevel: (row[2] ?? "1").trim() || "1",
      colorIndex,
      colorHex: colors[colorIndex] ?? "#9C27B0",
      syllableGame: (row[6] ?? "T").trim() || "T",
      stage: (row[7] ?? "-").trim() || "-",
      implemented: IMPLEMENTED_COUNTRIES.includes(country),
    });
  }
  return doors;
}

export function doorStyle(country: string, trackerCount: number): DoorStyle {
  if (ALWAYS_IN_PROCESS.includes(country)) return "inProcess";
  if (trackerCount >= TRACKERS_FOR_MASTERY) return "mastery";
  if (trackerCount > 0) return "inProcess";
  return "notStarted";
}

/**
 * The door that the app opens after twelve trackers: the next one, going around, that has fewer
 * than twelve. The games without trackers never have twelve. Undefined when every door has them.
 */
export function nextUnfinishedDoor(doors: Door[], current: number, trackersOf: (door: Door) => number): Door | undefined {
  const at = doors.findIndex((d) => d.number === current);
  return [...doors.slice(at + 1), ...doors.slice(0, at + 1)].find((d) => trackersOf(d) < TRACKERS_FOR_MASTERY);
}

export function pageCount(doorTotal: number): number {
  return Math.max(1, Math.ceil(doorTotal / DOORS_PER_PAGE));
}

export function doorsOnPage(doors: Door[], page: number): Door[] {
  return doors.slice(page * DOORS_PER_PAGE, (page + 1) * DOORS_PER_PAGE);
}

export function isLightColor(hex: string): boolean {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return false;
  const n = Number.parseInt(m[1], 16);
  const luminance = 0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255);
  return luminance > 170;
}

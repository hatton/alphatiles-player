import { describe, expect, it } from "vitest";
import { isLightColor, doorStyle, doorsOnPage, nextUnfinishedDoor, pageCount, parseColors, parseDoors } from "./doors";

const colorsTable = [
  ["Game Color Number", "Color Name", "Hex Code"],
  ["0", "themePurple", "#9C27B0"],
  ["1", "themeBlue", "#2196F3"],
];
const gamesTable = [
  ["Door", "Country", "ChallengeLevel", "Color", "InstructionAudio", "AudioDuration", "SyllOrTile", "StagesIncluded"],
  ["1", "Romania", "1", "5", "a", "1999", "T", "-"],
  ["2", "Peru", "2", "1", "a", "1999", "S", "3"],
  ["", "", "", "", "", "", "", ""],
  ["4", "Thailand", "155", "0", "a", "1999", "T", "-"],
];

describe("parseDoors", () => {
  const colors = parseColors(colorsTable);
  const doors = parseDoors(gamesTable, colors);

  it("numbers doors by row and skips rows without a country", () => {
    expect(doors.map((d) => [d.number, d.country])).toEqual([[1, "Romania"], [2, "Peru"], [3, "Thailand"]]);
  });
  it("looks up the door color in the colors table, with a fallback for a missing index", () => {
    expect(doors[1].colorHex).toBe("#2196F3");
    expect(doors[2].colorHex).toBe("#9C27B0");
    expect(doors[0].colorHex).toBe("#9C27B0");
  });
  it("keeps the level, mode and stage columns", () => {
    expect(doors[1]).toMatchObject({ challengeLevel: "2", syllableGame: "S", stage: "3" });
  });
  it("marks only the countries the web player implements", () => {
    const withUnknown = parseDoors([...gamesTable, ["5", "Atlantis", "1", "0", "a", "1999", "T", "-"]], colors);
    expect(withUnknown.map((d) => [d.country, d.implemented])).toEqual([["Romania", true], ["Peru", true], ["Thailand", true], ["Atlantis", false]]);
  });
  it("copes with missing tables", () => {
    expect(parseDoors(undefined, [])).toEqual([]);
  });
});

describe("doorStyle", () => {
  it.each([
    ["Peru", 0, "notStarted"],
    ["Peru", 1, "inProcess"],
    ["Peru", 11, "inProcess"],
    ["Peru", 12, "mastery"],
    ["Romania", 0, "inProcess"],
    ["Sudan", 12, "inProcess"],
  ])("%s with %i trackers is %s", (country, trackers, expected) => {
    expect(doorStyle(country, trackers)).toBe(expected);
  });
});

describe("nextUnfinishedDoor", () => {
  const doors = parseDoors(gamesTable, []);
  const next = (current: number, ...trackers: number[]) => nextUnfinishedDoor(doors, current, (d) => trackers[d.number - 1])?.number;
  it("is the door after the current one", () => {
    expect(next(1, 12, 3, 0)).toBe(2);
  });
  it("passes over doors with twelve trackers, and goes around", () => {
    expect(next(2, 0, 12, 12)).toBe(1);
  });
  it("is undefined when every door has twelve", () => {
    expect(next(2, 12, 12, 24)).toBeUndefined();
  });
});

describe("paging", () => {
  const doors = parseDoors(
    [gamesTable[0], ...Array.from({ length: 70 }, (_, i) => [String(i + 1), "Peru", "1", "0", "", "", "T", "-"])],
    [],
  );
  it("shows 33 doors per page", () => {
    expect(pageCount(doors.length)).toBe(3);
    expect(doorsOnPage(doors, 0)).toHaveLength(33);
    expect(doorsOnPage(doors, 2).map((d) => d.number)).toEqual([67, 68, 69, 70]);
  });
  it("has one page when there are no doors", () => {
    expect(pageCount(0)).toBe(1);
  });
});

describe("isLightColor", () => {
  it("is true for yellow and false for purple, black and bad input", () => {
    expect(isLightColor("#FFFF00")).toBe(true);
    expect(isLightColor("#9C27B0")).toBe(false);
    expect(isLightColor("#000000")).toBe(false);
    expect(isLightColor("nope")).toBe(false);
  });
});

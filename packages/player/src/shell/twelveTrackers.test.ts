import { describe, expect, it } from "vitest";
import { afterTrackerFilled } from "./twelveTrackers";

describe("afterTrackerFilled", () => {
  it("does nothing before the twelfth tracker", () => {
    for (const count of [0, 1, 11, 13, 23]) expect(afterTrackerFilled(count, 3).kind).toBe("playOn");
  });
  it.each([
    [1, "playOn"],
    [2, "exit"],
    [3, "celebrate"],
  ])("with setting %i, every twelfth tracker leads to %s", (setting, kind) => {
    expect(afterTrackerFilled(12, setting).kind).toBe(kind);
    expect(afterTrackerFilled(24, setting).kind).toBe(kind);
  });
});

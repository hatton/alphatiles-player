import { describe, expect, it } from "vitest";
import { autoSize } from "./autoSize";

const text = { width: 2, above: 1, below: 0.5 };

describe("autoSize", () => {
  it("is the largest size of the scale that fits both the width and the height", () => {
    expect(autoSize(text, 50, 1000, 5, 100, 2)).toBe(25);
    expect(autoSize(text, 49, 1000, 5, 100, 2)).toBe(23);
    expect(autoSize(text, 1000, 30, 5, 100, 2)).toBe(19);
  });
  it("stays within the smallest and the largest size", () => {
    expect(autoSize(text, 1, 1, 5, 100, 2)).toBe(5);
    expect(autoSize(text, 1000, 1000, 5, 50, 2)).toBe(49);
  });
});

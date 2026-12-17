import { describe, expect, it } from "vitest";
import { readFontBox } from "./fontBox";

/** A font file with one unused table and a `head` table, for an em of 1000 units. */
function font(yMin: number, yMax: number): Uint8Array {
  const view = new DataView(new ArrayBuffer(44 + 54));
  const record = (at: number, tag: string, offset: number) => {
    [...tag].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
    view.setUint32(at + 8, offset);
  };
  view.setUint16(4, 2);
  record(12, "cmap", 0);
  record(28, "head", 44);
  view.setUint16(44 + 18, 1000);
  view.setInt16(44 + 38, yMin);
  view.setInt16(44 + 42, yMax);
  return new Uint8Array(view.buffer);
}

describe("readFontBox", () => {
  it("gives the glyph box in font sizes, the part below the baseline as a positive number", () => {
    expect(readFontBox(font(-350, 1200))).toEqual({ above: 1.2, below: 0.35 });
  });
  it("is nothing for bytes that are not a font", () => {
    expect(readFontBox(new Uint8Array(5))).toBeUndefined();
    expect(readFontBox(new Uint8Array(200))).toBeUndefined();
  });
});

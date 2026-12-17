/** How far a font's glyphs reach above and below the baseline, for a font size of 1. */
export interface FontBox {
  above: number;
  below: number;
}

/** Reads the bounding box of all glyphs from the `head` table of a TrueType or OpenType font. */
export function readFontBox(bytes: Uint8Array): FontBox | undefined {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.byteLength < 12) return undefined;
  const tableCount = view.getUint16(4);
  for (let i = 0; i < tableCount; i++) {
    const record = 12 + i * 16;
    if (record + 16 > bytes.byteLength) return undefined;
    if (String.fromCharCode(...bytes.subarray(record, record + 4)) !== "head") continue;
    const head = view.getUint32(record + 8);
    if (head + 54 > bytes.byteLength) return undefined;
    const unitsPerEm = view.getUint16(head + 18);
    return { above: view.getInt16(head + 42) / unitsPerEm, below: -view.getInt16(head + 38) / unitsPerEm };
  }
  return undefined;
}

/** Text measures for a font size of 1. `above` and `below` are the room that the font asks for around its baseline. */
export interface UnitText {
  width: number;
  above: number;
  below: number;
}

/**
 * The font size that Android's uniform auto-sizing (autoSizeTextType="uniform", one line, with
 * font padding) gives a text: the largest of min, min+step, … up to max with which it fits the
 * available room, or min when none does. All lengths are in one unit.
 */
export function autoSize(text: UnitText, width: number, height: number, min: number, max: number, step: number): number {
  const fits = (size: number) => text.width * size <= width && (text.above + text.below) * size <= height;
  let best = min;
  for (let i = 1; min + i * step <= max + 1e-6; i++) if (fits(min + i * step)) best = min + i * step;
  return best;
}

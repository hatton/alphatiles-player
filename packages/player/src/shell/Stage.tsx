import { createContext, useContext, useLayoutEffect, useMemo, useState, type ButtonHTMLAttributes, type CSSProperties, type ReactNode, type Ref } from "react";
import type { Bundle } from "../bundle/loadBundle";
import type { FontBox } from "../bundle/fontBox";
import { autoSize, type UnitText } from "./autoSize";

/*
 * The games are laid out as the Android app's XML layouts are: by guidelines at fractions of the
 * screen's width and height, with text sizes and margins in dp. The functions here take those
 * numbers as they stand in res/layout/*.xml. Horizontal fractions count from the start edge,
 * which is the right one when the language is written from right to left.
 */

/** A place on the stage in pixels, as a style. */
export interface Box extends CSSProperties {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** Margins inside a box, in dp. */
interface Margins {
  top?: number;
  bottom?: number;
  start?: number;
  end?: number;
}

export interface StageApi {
  width: number;
  height: number;
  rtl: boolean;
  landscape: boolean;
  /** Pixels of a length in dp or sp. */
  dp(n: number): number;
  /** The area between four guidelines: start, top, end and bottom. */
  box(start: number, top: number, end: number, bottom: number, margins?: Margins): Box;
  /** The largest square between four guidelines (layout_constraintDimensionRatio="1"), by default in the middle. */
  square(start: number, top: number, end: number, bottom: number, bias?: { horizontal?: number; vertical?: number }): Box;
  /** The measures of a text in the language's font. */
  measure(text: string, bold: boolean): UnitText;
  /** How far down to move a line of text, for a font size of 1, so that it sits as Android puts it. */
  shift(bold: boolean): number;
}

/** A phone's width in dp: the Android app was compared on a screen of 1080 pixels at 420 dpi. */
const WIDTH_DP = 1080 / 2.625;
/** The same phone lying on its side. */
const LANDSCAPE_WIDTH_DP = 1920 / 2.625;

const StageContext = createContext<StageApi | undefined>(undefined);

export function useStage(): StageApi {
  const stage = useContext(StageContext);
  if (!stage) throw new Error("useStage() must be called inside a Stage");
  return stage;
}

function makeMeasurer(fontBoxes: Bundle["fontBoxes"], fontFamily: string) {
  const context = document.createElement("canvas").getContext("2d")!;
  const cache = new Map<string, TextMetrics>();
  const metrics = (text: string, bold: boolean) => {
    const key = `${bold}${text}`;
    let m = cache.get(key);
    if (!m) {
      context.font = `${bold ? "700" : "400"} 100px ${fontFamily ? `"${fontFamily}", ` : ""}sans-serif`;
      m = context.measureText(text);
      cache.set(key, m);
    }
    return m;
  };
  const glyphBox = (bold: boolean): FontBox => {
    const m = metrics("x", bold);
    const box = (bold && fontBoxes.bold) || fontBoxes.regular;
    // Android's font padding reaches the glyph box, and the font's ascent and descent at least.
    return { above: Math.max(box?.above ?? 0, m.fontBoundingBoxAscent / 100), below: Math.max(box?.below ?? 0, m.fontBoundingBoxDescent / 100) };
  };
  return {
    measure: (text: string, bold: boolean): UnitText => ({ width: metrics(text, bold).width / 100, ...glyphBox(bold) }),
    shift: (bold: boolean) => {
      const m = metrics("x", bold);
      const { above, below } = glyphBox(bold);
      return (above - below - (m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 100) / 2;
    },
  };
}

export function StageProvider({ bundle, rtl, landscape, children }: { bundle: Bundle; rtl: boolean; landscape: boolean; children: ReactNode }) {
  const [element, setElement] = useState<HTMLDivElement | null>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });

  useLayoutEffect(() => {
    if (!element) return;
    const read = () => setSize({ width: element.clientWidth, height: element.clientHeight });
    read();
    const observer = new ResizeObserver(read);
    observer.observe(element);
    return () => observer.disconnect();
  }, [element]);

  const measurer = useMemo(() => makeMeasurer(bundle.fontBoxes, bundle.fontFamily), [bundle]);
  const stage = useMemo((): StageApi => {
    const { width, height } = size;
    const dp = (n: number) => (n * width) / (landscape ? LANDSCAPE_WIDTH_DP : WIDTH_DP);
    const place = (start: number, top: number, w: number, h: number): Box => ({
      position: "absolute",
      left: rtl ? width - start - w : start,
      top,
      width: w,
      height: h,
    });
    const box: StageApi["box"] = (start, top, end, bottom, m = {}) => {
      const x = start * width + dp(m.start ?? 0);
      const y = top * height + dp(m.top ?? 0);
      return place(x, y, end * width - dp(m.end ?? 0) - x, bottom * height - dp(m.bottom ?? 0) - y);
    };
    return {
      width,
      height,
      rtl,
      landscape,
      dp,
      box,
      square: (start, top, end, bottom, { horizontal = 0.5, vertical = 0.5 } = {}) => {
        const w = (end - start) * width;
        const h = (bottom - top) * height;
        const side = Math.min(w, h);
        return place(start * width + (w - side) * horizontal, top * height + (h - side) * vertical, side, side);
      },
      ...measurer,
    };
  }, [size, rtl, landscape, measurer]);

  return (
    <div ref={setElement} className="at-screen">
      {size.width > 0 && <StageContext.Provider value={stage}>{children}</StageContext.Provider>}
    </div>
  );
}

interface TextBoxProps extends Omit<ButtonHTMLAttributes<HTMLElement>, "style"> {
  box: Box;
  text: string;
  /** autoSizeMinTextSize and autoSizeMaxTextSize, in sp. */
  min?: number;
  max?: number;
  /** A fixed textSize in sp, for a view without auto-sizing. */
  size?: number;
  /** android:padding, in dp. */
  pad?: number;
  bold?: boolean;
  align?: "center" | "bottom";
  /** A picture at the top of the box, over which the text does not move. */
  picture?: ReactNode;
  style?: CSSProperties;
  /** What to show in place of `text`, which still decides the size. */
  children?: ReactNode;
  [data: `data-${string}`]: unknown;
}

/** An Android TextView with one centered line of text. It is a button when it has an onClick. */
export function TextBox({ box, text, min = 5, max = 100, size, pad = 2, bold = false, align = "center", picture, style, children, onClick, className = "", ...rest }: TextBoxProps) {
  const stage = useStage();
  const inner = stage.dp(pad) * 2;
  const unit = stage.measure(text, bold);
  const fontSize = size ? stage.dp(size) : autoSize(unit, box.width - inner, box.height - inner, stage.dp(min), stage.dp(max), stage.dp(2));
  const line = text !== "" && (
    <span className="at-line" style={{ lineHeight: unit.above + unit.below, transform: `translateY(${stage.shift(bold) * fontSize}px)` }}>
      {children ?? text}
    </span>
  );
  const props = {
    ...rest,
    className: `at-text ${className}`,
    style: { ...box, fontSize, fontWeight: bold ? 700 : 400, alignItems: align === "bottom" ? "flex-end" : "center", paddingBottom: align === "bottom" ? stage.dp(pad) : 0, ...style },
    children: (
      <>
        {picture}
        {line}
      </>
    ),
  };
  return onClick ? <button {...props} onClick={onClick} /> : <div {...props} />;
}

interface ImageBoxProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "style"> {
  box: Box;
  src: string | undefined;
  alt?: string;
  /** android:padding, in dp. */
  pad?: number;
  /** True for a picture that is a view's background, which Android stretches over the view. */
  stretch?: boolean;
  /** True to mirror the picture, as the app does with arrows in a right-to-left language. */
  mirrored?: boolean;
  style?: CSSProperties;
  ref?: Ref<HTMLButtonElement>;
  [data: `data-${string}`]: unknown;
}

/** An Android ImageView, or a view with a picture as its background. It can always be pressed. */
export function ImageBox({ box, src, alt = "", pad = 0, stretch, mirrored, style, className = "", ...rest }: ImageBoxProps) {
  const stage = useStage();
  return (
    <button {...rest} className={`at-image ${className}`} style={{ ...box, padding: stage.dp(pad), ...style }}>
      {src && <img src={src} alt={alt} style={{ objectFit: stretch ? "fill" : "contain", transform: mirrored ? "scaleX(-1)" : undefined }} />}
    </button>
  );
}

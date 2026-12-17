import { unzipSync } from "fflate";
import type { Tables } from "../model";
import { readFontBox, type FontBox } from "./fontBox";

export interface PackJson {
  formatVersion: number;
  id: string;
  tables: Tables;
  images: Record<string, string>;
  audio: Record<string, string>;
  fonts: Record<string, string>;
}

export interface Bundle {
  pack: PackJson;
  /** An object URL for the image with this Android resource name, or undefined. */
  imageUrl(name: string): string | undefined;
  audioUrl(name: string): string | undefined;
  hasAudio(name: string): boolean;
  /** The CSS font-family that holds the pack's fonts, or "" when the pack has none. */
  fontFamily: string;
  /** The glyph boxes of the pack's upright fonts, where they can be read. */
  fontBoxes: { regular?: FontBox; bold?: FontBox };
}

const MIME: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  gif: "image/gif",
  webp: "image/webp",
  svg: "image/svg+xml",
  mp3: "audio/mpeg",
  ogg: "audio/ogg",
  wav: "audio/wav",
  m4a: "audio/mp4",
  ttf: "font/ttf",
  otf: "font/otf",
  woff: "font/woff",
  woff2: "font/woff2",
};

export const PACK_FONT_FAMILY = "AlphaTilesPack";

export async function loadBundle(url: string): Promise<Bundle> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Could not load the bundle ${url}: HTTP ${response.status}`);
  const files = unzipSync(new Uint8Array(await response.arrayBuffer()));
  const packBytes = files["pack.json"];
  if (!packBytes) throw new Error(`The bundle ${url} has no pack.json`);
  const pack = JSON.parse(new TextDecoder().decode(packBytes)) as PackJson;

  const urls = new Map<string, string>();
  const urlForPath = (path: string | undefined) => {
    if (!path || !files[path]) return undefined;
    let u = urls.get(path);
    if (!u) {
      const ext = path.split(".").pop()!.toLowerCase();
      u = URL.createObjectURL(new Blob([files[path] as BlobPart], { type: MIME[ext] ?? "application/octet-stream" }));
      urls.set(path, u);
    }
    return u;
  };

  let fontFamily = "";
  const fontBoxes: Bundle["fontBoxes"] = {};
  for (const [name, path] of Object.entries(pack.fonts ?? {})) {
    const bytes = files[path];
    if (!bytes) continue;
    const bold = /_b$|bold/i.test(name);
    const italic = /_i$|_bi$|italic/i.test(name);
    try {
      const face = new FontFace(PACK_FONT_FAMILY, bytes.slice().buffer as ArrayBuffer, {
        weight: bold ? "700" : "400",
        style: italic ? "italic" : "normal",
      });
      await face.load();
      document.fonts.add(face);
      fontFamily = PACK_FONT_FAMILY;
      if (!italic) fontBoxes[bold ? "bold" : "regular"] ??= readFontBox(bytes);
    } catch (e) {
      console.warn(`Could not load the font ${path}`, e);
    }
  }

  return {
    pack,
    imageUrl: (name) => urlForPath(pack.images?.[name]),
    audioUrl: (name) => urlForPath(pack.audio?.[name]),
    hasAudio: (name) => !!pack.audio?.[name] && !!files[pack.audio[name]],
    fontFamily,
    fontBoxes,
  };
}

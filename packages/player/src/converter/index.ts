import { strToU8, zipSync, type Zippable } from "fflate";

export interface AlphaTilesPack {
  formatVersion: 1;
  id: string;
  tables: Record<string, string[][]>;
  images: Record<string, string>;
  audio: Record<string, string>;
  fonts: Record<string, string>;
}

const DENSITY_ORDER = ["drawable-xhdpi", "drawable-xxhdpi", "drawable-xxxhdpi", "drawable-hdpi", "drawable", "drawable-mdpi", "drawable-ldpi"];
const IMAGE_EXTENSIONS = new Set(["png", "jpg", "jpeg", "webp", "gif"]);
const AUDIO_EXTENSIONS = new Set(["mp3", "ogg", "wav", "m4a"]);
const FONT_EXTENSIONS = new Set(["ttf", "otf"]);

export function splitTable(text: string): string[][] {
  const withoutBom = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  return withoutBom
    .split(/\r?\n/)
    .filter((line) => line.length > 0)
    .map((line) => line.split("\t"));
}

interface PathParts {
  dir: string;
  name: string;
  ext: string;
}

function splitPath(path: string): PathParts | undefined {
  const slash = path.lastIndexOf("/");
  const file = path.slice(slash + 1);
  const dot = file.lastIndexOf(".");
  if (dot <= 0) return undefined;
  return { dir: path.slice(0, slash + 1), name: file.slice(0, dot), ext: file.slice(dot + 1).toLowerCase() };
}

function densityRank(dir: string): number {
  const match = /^res\/(drawable[^/]*)\/$/.exec(dir);
  if (!match) return -1;
  const folder = match[1].replace(/-v\d+$/, "");
  return DENSITY_ORDER.indexOf(folder);
}

export function convertAndroidPack(files: Map<string, Uint8Array>, options: { id: string }): Uint8Array {
  const decoder = new TextDecoder("utf-8");
  const tables: Record<string, string[][]> = {};
  const images: Record<string, string> = {};
  const audio: Record<string, string> = {};
  const fonts: Record<string, string> = {};
  const imageRank: Record<string, number> = {};
  const zipEntries: Zippable = {};

  const paths = [...files.keys()].sort();
  for (const path of paths) {
    const bytes = files.get(path)!;
    const parts = splitPath(path);
    if (!parts) continue;
    const { dir, name, ext } = parts;

    if (dir === "res/raw/" && ext === "txt" && name.startsWith("aa_")) {
      tables[name.slice(3)] = splitTable(decoder.decode(bytes));
    } else if (dir === "res/raw/" && AUDIO_EXTENSIONS.has(ext)) {
      const zipPath = `audio/${name}.${ext}`;
      audio[name] = zipPath;
      zipEntries[zipPath] = [bytes, { level: 0 }];
    } else if (dir === "res/font/" && FONT_EXTENSIONS.has(ext)) {
      const zipPath = `fonts/${name}.${ext}`;
      fonts[name] = zipPath;
      zipEntries[zipPath] = [bytes, { level: 0 }];
    } else if (IMAGE_EXTENSIONS.has(ext)) {
      const rank = densityRank(dir);
      if (rank < 0) continue;
      if (name in imageRank && imageRank[name] <= rank) continue;
      if (name in images) delete zipEntries[images[name]];
      imageRank[name] = rank;
      const zipPath = `images/${name}.${ext}`;
      images[name] = zipPath;
      zipEntries[zipPath] = [bytes, { level: 0 }];
    }
  }

  const pack: AlphaTilesPack = { formatVersion: 1, id: options.id, tables, images, audio, fonts };
  zipEntries["pack.json"] = [strToU8(JSON.stringify(pack)), { level: 6 }];
  return zipSync(zipEntries);
}

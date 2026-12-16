import { unzipSync } from "fflate";
import { parseColors, parseDoors, type Door, type Table } from "./doors";

export interface PackJson {
  id: string;
  tables: Record<string, Table>;
  images: Record<string, string>;
  fonts: Record<string, string>;
}

export interface LoadedPack {
  id: string;
  bundleUrl: string;
  langName: string;
  gameName: string;
  nameWord: string;
  doors: Door[];
  colors: string[];
  names: Table | undefined;
  avatarUrls: string[];
  fontFamily: string | null;
  dispose: () => void;
}

function langInfoValue(table: Table | undefined, prefix: string): string {
  const row = (table ?? []).find((r) => (r[0] ?? "").startsWith(prefix));
  return (row?.[1] ?? "").trim();
}

function mimeFor(path: string): string {
  return path.endsWith(".png") ? "image/png" : path.endsWith(".jpg") ? "image/jpeg" : "application/octet-stream";
}

export function readPack(id: string, bundleUrl: string, zipBytes: Uint8Array): LoadedPack {
  const entries = unzipSync(zipBytes);
  const packBytes = entries["pack.json"];
  if (!packBytes) throw new Error("The bundle has no pack.json");
  const pack = JSON.parse(new TextDecoder().decode(packBytes)) as PackJson;
  const tables = pack.tables ?? {};
  const colors = parseColors(tables.colors);
  const doors = parseDoors(tables.games, colors);

  const objectUrls: string[] = [];
  const imageUrl = (name: string): string | null => {
    const path = pack.images?.[name];
    const bytes = path ? entries[path] : undefined;
    if (!bytes || !path) return null;
    const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: mimeFor(path) }));
    objectUrls.push(url);
    return url;
  };
  const avatarUrls: string[] = [];
  for (let i = 1; i <= 12; i++) {
    const n = String(i).padStart(2, "0");
    avatarUrls.push(imageUrl(`zz_avataricon${n}`) ?? imageUrl(`zz_avatar${n}`) ?? "");
  }

  let fontFamily: string | null = null;
  const fontNames = Object.keys(pack.fonts ?? {});
  const fontName = fontNames.find((n) => /_r$|regular/i.test(n)) ?? fontNames[0];
  if (fontName && typeof FontFace !== "undefined") {
    const bytes = entries[pack.fonts[fontName]];
    if (bytes) {
      fontFamily = `pack-${id}`;
      const face = new FontFace(fontFamily, bytes.slice().buffer as ArrayBuffer);
      face.load().then((f) => document.fonts.add(f), () => undefined);
    }
  }

  return {
    id,
    bundleUrl,
    langName: langInfoValue(tables.langinfo, "1.") || id,
    gameName: langInfoValue(tables.langinfo, "7.") || "Alpha Tiles",
    nameWord: langInfoValue(tables.langinfo, "10.") || "Player",
    doors,
    colors,
    names: tables.names,
    avatarUrls,
    fontFamily,
    dispose: () => objectUrls.forEach((u) => URL.revokeObjectURL(u)),
  };
}

export async function loadPack(id: string, bundleUrl: string): Promise<LoadedPack> {
  const response = await fetch(bundleUrl);
  if (!response.ok) throw new Error(`Could not fetch the bundle (${response.status})`);
  return readPack(id, bundleUrl, new Uint8Array(await response.arrayBuffer()));
}

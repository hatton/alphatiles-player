import { readdirSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { basename, dirname, join, relative, resolve } from "node:path";
import { unzipSync, strFromU8 } from "fflate";
import { convertAndroidPack, type AlphaTilesPack } from "../src/converter/index.ts";

export function readFolder(root: string): Map<string, Uint8Array> {
  const files = new Map<string, Uint8Array>();
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else files.set(relative(root, full).split("\\").join("/"), new Uint8Array(readFileSync(full)));
    }
  };
  walk(root);
  return files;
}

const [folderArg, outArg] = process.argv.slice(2);
if (!folderArg || !outArg) {
  console.error("usage: alphatiles-convert <languageFolder> <out.alphatiles>");
  process.exit(1);
}
const folder = resolve(folderArg);
const out = resolve(outArg);
const bundle = convertAndroidPack(readFolder(folder), { id: basename(folder) });
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, bundle);
const pack = JSON.parse(strFromU8(unzipSync(bundle)["pack.json"])) as AlphaTilesPack;
console.log(
  `${basename(folder)}: ${Object.keys(pack.tables).length} tables, ${Object.keys(pack.images).length} images, ` +
    `${Object.keys(pack.audio).length} audio, ${Object.keys(pack.fonts).length} fonts, ${bundle.length} bytes -> ${out}`,
);

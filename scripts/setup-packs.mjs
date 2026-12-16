import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const assets = join(root, "language-assets");
const bundles = join(root, "bundles");

if (!existsSync(assets)) {
  execFileSync("git", ["clone", "--depth", "1", "https://github.com/AlphaTiles/PublicLanguageAssets.git", assets], { stdio: "inherit" });
}
mkdirSync(bundles, { recursive: true });

const { convertAndroidPack, splitTable } = await import(pathToUrl(join(root, "packages/player/src/converter/index.ts")));

function pathToUrl(p) {
  return new URL(`file:///${p.replace(/\\/g, "/")}`).href;
}

function readFolder(base) {
  const files = new Map();
  const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else files.set(full.slice(base.length + 1).replace(/\\/g, "/"), new Uint8Array(readFileSync(full)));
    }
  };
  walk(base);
  return files;
}

const index = [];
for (const entry of readdirSync(assets, { withFileTypes: true })) {
  if (!entry.isDirectory() || entry.name === "templateTemplate" || entry.name.startsWith(".")) continue;
  const gamesFile = join(assets, entry.name, "res", "raw", "aa_games.txt");
  if (!existsSync(gamesFile)) continue;
  if (splitTable(readFileSync(gamesFile, "utf8")).length < 2) continue;
  const files = readFolder(join(assets, entry.name));
  const bundle = convertAndroidPack(files, { id: entry.name });
  const file = `${entry.name}.alphatiles`;
  writeFileSync(join(bundles, file), bundle);
  const langinfo = splitTable(new TextDecoder().decode(files.get("res/raw/aa_langinfo.txt")));
  const valueOf = (label) => langinfo.find((row) => row[0]?.includes(label))?.[1] ?? "";
  index.push({ id: entry.name, file, name: valueOf("Lang Name (In Local Lang)"), gameName: valueOf("Game Name (In Local Lang)") });
  console.log(`${entry.name}: ${bundle.length} bytes`);
}
writeFileSync(join(bundles, "index.json"), JSON.stringify(index, null, 2));
console.log(`wrote ${index.length} bundles and index.json`);

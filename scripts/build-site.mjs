// Assembles the static site that is deployed to Cloudflare (see wrangler.jsonc) into <root>/site.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { unzipSync, zipSync, strFromU8 } from "fflate";
import sharp from "sharp";

const MiB = 1024 * 1024;
const SHRINK_ABOVE = 24 * MiB;
const HARD_LIMIT = 25 * MiB;

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const site = path.join(root, "site");
const playerDist = path.join(root, "packages", "player", "dist");
const demoDist = path.join(root, "packages", "demo", "dist");
const bundlesDir = path.join(root, "bundles");

function run(args) {
  console.log(`> pnpm ${args.join(" ")}`);
  const r = spawnSync(`pnpm ${args.join(" ")}`, { cwd: root, stdio: "inherit", shell: true });
  if (r.status !== 0) throw new Error(`pnpm ${args.join(" ")} failed with exit code ${r.status}`);
}

function mb(n) {
  return (n / MiB).toFixed(2) + " MiB";
}

// Re-encodes every PNG in the bundle with a palette and re-zips with the same entry order and layout.
async function shrinkBundle(file) {
  const input = new Uint8Array(fs.readFileSync(file));
  const entries = unzipSync(input);
  const out = {};
  let before = 0;
  let after = 0;
  for (const [name, data] of Object.entries(entries)) {
    if (name.toLowerCase().endsWith(".png")) {
      before += data.length;
      const encoded = await sharp(Buffer.from(data)).png({ palette: true, quality: 80, effort: 7 }).toBuffer();
      const keep = encoded.length < data.length ? new Uint8Array(encoded) : data;
      after += keep.length;
      out[name] = [keep, { level: 0 }];
    } else if (name === "pack.json") {
      out[name] = [data, { level: 6 }];
    } else {
      out[name] = [data, { level: 0 }];
    }
  }
  console.log(`  PNG images: ${mb(before)} -> ${mb(after)}`);
  return zipSync(out);
}

function listFiles(dir) {
  const result = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) result.push(...listFiles(full));
    else result.push(full);
  }
  return result;
}

async function main() {
  run(["-C", "packages/player", "build"]);
  run(["-C", "packages/demo", "build"]);
  for (const dir of [playerDist, demoDist]) {
    if (!fs.existsSync(dir)) throw new Error(`Expected build output is missing: ${dir}`);
  }

  fs.rmSync(site, { recursive: true, force: true });
  fs.mkdirSync(site, { recursive: true });
  fs.cpSync(demoDist, site, { recursive: true });
  fs.cpSync(playerDist, path.join(site, "player"), { recursive: true });

  const siteBundles = path.join(site, "bundles");
  fs.mkdirSync(siteBundles);
  const indexFile = path.join(bundlesDir, "index.json");
  if (!fs.existsSync(indexFile)) throw new Error(`Missing ${indexFile}; run pnpm setup-packs first.`);
  fs.copyFileSync(indexFile, path.join(siteBundles, "index.json"));

  for (const name of fs.readdirSync(bundlesDir).filter((n) => n.endsWith(".alphatiles"))) {
    const src = path.join(bundlesDir, name);
    const dest = path.join(siteBundles, name);
    const size = fs.statSync(src).size;
    if (size <= SHRINK_ABOVE) {
      fs.copyFileSync(src, dest);
      console.log(`${name}: ${mb(size)}, copied unchanged`);
      continue;
    }
    console.log(`${name}: ${mb(size)} is over ${mb(SHRINK_ABOVE)}, re-encoding its PNG images`);
    const zipped = await shrinkBundle(src);
    fs.writeFileSync(dest, zipped);
    console.log(`  ${name}: ${mb(size)} -> ${mb(zipped.length)}`);
    if (zipped.length >= HARD_LIMIT) {
      throw new Error(
        `${name} is still ${mb(zipped.length)} after re-encoding; Cloudflare static assets allow less than ${mb(HARD_LIMIT)} per file.`
      );
    }
    const packBefore = strFromU8(unzipSync(new Uint8Array(fs.readFileSync(src)))["pack.json"]);
    const packAfter = strFromU8(unzipSync(zipped)["pack.json"]);
    if (packBefore !== packAfter) throw new Error(`${name}: pack.json changed while re-zipping`);
  }

  // Report and enforce the per-file limit on everything in site/.
  let total = 0;
  const big = [];
  for (const f of listFiles(site)) {
    const size = fs.statSync(f).size;
    total += size;
    if (size >= HARD_LIMIT) throw new Error(`${path.relative(site, f)} is ${mb(size)}, over the 25 MiB limit.`);
    if (size > MiB) big.push([path.relative(site, f).replaceAll("\\", "/"), size]);
  }
  console.log("\nFiles over 1 MiB in site/:");
  for (const [f, size] of big.sort((a, b) => b[1] - a[1])) console.log(`  ${mb(size).padStart(11)}  ${f}`);
  console.log(`Total: ${mb(total)} in ${listFiles(site).length} files`);
}

main().catch((e) => {
  console.error(`\nbuild-site failed: ${e.message}`);
  process.exit(1);
});

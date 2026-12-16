import { createReadStream, existsSync, renameSync, statSync } from "node:fs";
import { dirname, join, normalize, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import type { Connect, Plugin } from "vite";
import { defineConfig } from "vitest/config";

const here = dirname(fileURLToPath(import.meta.url));
const bundlesDir = resolve(here, "../../bundles");

/** Serves the workspace's bundles/ folder at /bundles/ in dev and preview. */
function serveBundles(): Plugin {
  const middleware: Connect.NextHandleFunction = (req, res, next) => {
    const url = decodeURIComponent((req.url ?? "").split("?")[0]);
    if (!url.startsWith("/bundles/")) return next();
    const file = normalize(join(bundlesDir, url.slice("/bundles/".length)));
    if (!file.startsWith(bundlesDir) || !existsSync(file) || !statSync(file).isFile()) {
      res.statusCode = 404;
      res.end("Not found");
      return;
    }
    res.setHeader("Content-Type", file.endsWith(".json") ? "application/json" : "application/octet-stream");
    res.setHeader("Content-Length", statSync(file).size);
    createReadStream(file).pipe(res);
  };
  return {
    name: "alphatiles-serve-bundles",
    configureServer: (server) => void server.middlewares.use(middleware),
    configurePreviewServer: (server) => void server.middlewares.use(middleware),
  };
}

/** The package ships the page as alphatiles-player.htm. */
function renameHtml(): Plugin {
  let outDir = "";
  return {
    name: "alphatiles-rename-html",
    apply: "build",
    configResolved: (config) => void (outDir = resolve(config.root, config.build.outDir)),
    closeBundle() {
      const from = join(outDir, "index.html");
      if (existsSync(from)) renameSync(from, join(outDir, "alphatiles-player.htm"));
    },
  };
}

export default defineConfig({
  base: "./",
  plugins: [react(), serveBundles(), renameHtml()],
  server: { port: 5180, strictPort: true },
  preview: { port: 5180, strictPort: true },
  build: { assetsInlineLimit: 0 },
  test: { include: ["src/**/*.test.ts", "src/**/*.test.tsx"] },
});

import type { Plugin } from "vite";
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));

const MIME: Record<string, string> = {
  ".htm": "text/html; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".map": "application/json; charset=utf-8",
  ".alphatiles": "application/zip",
  ".zip": "application/zip",
  ".png": "image/png",
  ".mp3": "audio/mpeg",
  ".ttf": "font/ttf",
  ".woff2": "font/woff2",
};

type Middlewares = { use: (fn: (req: any, res: any, next: () => void) => void) => void };

function mount(middlewares: Middlewares, prefix: string, dir: string) {
  middlewares.use((req, res, next) => {
    const url = new URL(req.url ?? "/", "http://localhost");
    if (!url.pathname.startsWith(prefix)) return next();
    const rel = decodeURIComponent(url.pathname.slice(prefix.length));
    const file = path.resolve(dir, rel);
    if (file !== dir && !file.startsWith(dir + path.sep)) return next();
    fs.stat(file, (err, stat) => {
      if (err || !stat.isFile()) {
        res.statusCode = 404;
        res.end("Not found");
        return;
      }
      res.setHeader("Content-Type", MIME[path.extname(file).toLowerCase()] ?? "application/octet-stream");
      res.setHeader("Content-Length", stat.size);
      res.setHeader("Cache-Control", "no-cache");
      fs.createReadStream(file).pipe(res);
    });
  });
}

function staticMounts(): Plugin {
  const mounts: [string, string][] = [
    ["/bundles/", path.resolve(here, "../../bundles")],
    ["/player/", path.resolve(here, "../player/dist")],
  ];
  return {
    name: "alphatiles-static-mounts",
    configureServer(server) {
      for (const [prefix, dir] of mounts) mount(server.middlewares, prefix, dir);
    },
    configurePreviewServer(server) {
      for (const [prefix, dir] of mounts) mount(server.middlewares, prefix, dir);
    },
  };
}

export default defineConfig({
  plugins: [react(), staticMounts()],
  server: { port: 5190, strictPort: true },
  preview: { port: 5190, strictPort: true },
  test: { environment: "node", include: ["src/**/*.test.ts"] },
});

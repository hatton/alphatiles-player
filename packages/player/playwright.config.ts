import { defineConfig } from "@playwright/test";

const port = Number(process.env.AT_PORT ?? 5180);

export default defineConfig({
  testDir: "./e2e",
  timeout: 60_000,
  use: { baseURL: `http://localhost:${port}`, viewport: { width: 400, height: 700 } },
  webServer: {
    command: `pnpm exec vite --port ${port} --strictPort`,
    url: `http://localhost:${port}`,
    reuseExistingServer: false,
    timeout: 60_000,
  },
});

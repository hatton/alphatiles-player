// Opens doors of the demo against the real player and records what each game shows.
// Usage: node e2e/demo-doors.mjs <baseUrl> <outDir> <languageName> <door> [<door> ...]
import { chromium } from "@playwright/test";
import fs from "node:fs";

const [base, out, language, ...doors] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1100, height: 900 } });
const log = [];
page.on("console", (m) => {
  if (m.type() === "error" || m.type() === "warning") log.push(`console.${m.type()}: ${m.text()}`);
});
page.on("pageerror", (e) => log.push(`pageerror: ${e.message}`));
await page.addInitScript(() => {
  if (window.top === window) {
    window.__msgs = [];
    window.addEventListener("message", (e) => {
      if (e.data && e.data.source === "alphatiles-player") window.__msgs.push(e.data);
    });
  }
});

await page.goto(base);
await page.locator(".lang-card", { hasText: language }).first().click();
await page.getByRole("button", { name: /^Choose / }).first().click();

for (const door of doors) {
  await page.locator(".door-grid").waitFor();
  for (let i = 0; i < 5 && (await page.locator(`[data-door="${door}"]`).count()) === 0; i++) {
    await page.getByRole("button", { name: "Next page" }).click();
  }
  await page.evaluate(() => (window.__msgs = []));
  await page.locator(`[data-door="${door}"]`).click();
  const frame = page.frameLocator("iframe");
  let started = true;
  try {
    await page.waitForFunction(() => window.__msgs.some((m) => m.type === "gameStarted"), null, { timeout: 30000 });
  } catch {
    started = false;
  }
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${out}/${language}-door${door}.png` });
  const msgs = await page.evaluate(() => window.__msgs.map((m) => JSON.stringify(m)));
  const unavailable = (await frame.getByTestId("not-available").count()) > 0;
  log.push(`${started && !unavailable ? "PASS" : "FAIL"}: ${language} door ${door} started=${started} unavailable=${unavailable} msgs=${msgs.join(" ")}`);
  await page.evaluate(() => (window.__msgs = []));
  await frame.getByTestId("home").click({ timeout: 5000 }).catch(() => {});
  const exited = await page.locator(".door-grid").waitFor({ timeout: 5000 }).then(() => true, () => false);
  log.push(`${exited ? "PASS" : "FAIL"}: home button returns to the doors menu from door ${door}: ${exited}`);
  if (!exited) break;
}
await browser.close();
fs.writeFileSync(`${out}.log`, log.join("\n") + "\n");
console.log(log.join("\n"));

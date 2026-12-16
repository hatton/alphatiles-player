import { chromium } from "@playwright/test";
import fs from "node:fs";

const out = process.argv[2];
fs.mkdirSync(out, { recursive: true });
const base = "http://localhost:5190";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1100, height: 900 } });
const log = [];
page.on("console", (m) => log.push(`console.${m.type()}: ${m.text()}`));
page.on("pageerror", (e) => log.push(`pageerror: ${e.message}`));

const realPlayer = (await page.request.get(`${base}/player/alphatiles-player.htm`)).ok();
log.push(`real player present: ${realPlayer}`);
if (!realPlayer) {
  await page.route("**/player/alphatiles-player.htm*", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: `<button id=p onclick="parent.postMessage({source:'alphatiles-player',type:'progress',points:25,trackerCount:3,pointsDelta:5},'*')">progress</button>
             <button id=x onclick="parent.postMessage({source:'alphatiles-player',type:'exit'},'*')">exit</button>`,
    }),
  );
}
const check = (name, ok) => { log.push(`${ok ? "PASS" : "FAIL"}: ${name}`); };

await page.goto(base);
await page.getByText("Choose a language").waitFor();
check("language list has 2 languages", (await page.locator(".lang-card").count()) === 2);
await page.screenshot({ path: `${out}/1-languages.png` });

await page.locator(".lang-card", { hasText: "English" }).first().click();
await page.getByText("Who is playing?").waitFor();
check("12 avatars", (await page.locator(".avatar-card").count()) === 12);
await page.locator(".name-button").nth(2).click();
await page.locator(".name-input").fill("Mia");
await page.locator(".name-input").press("Enter");
check("rename works", (await page.locator(".name-button", { hasText: "Mia" }).count()) === 1);
await page.screenshot({ path: `${out}/2-players.png` });

await page.getByRole("button", { name: "Choose Mia" }).click();
await page.locator(".door-grid").waitFor();
check("33 doors on page 1", (await page.locator(".door").count()) === 33);
await page.screenshot({ path: `${out}/3-doors.png` });
await page.getByRole("button", { name: "Next page" }).click();
check("page 2 starts at door 34", (await page.locator(".door").first().getAttribute("data-door")) === "34");
await page.screenshot({ path: `${out}/4-doors-page2.png` });
await page.getByRole("button", { name: "Previous page" }).click();

await page.locator('.door[data-door="3"]').click();
const iframe = page.locator("iframe");
await iframe.waitFor();
const src = await iframe.getAttribute("src");
log.push(`iframe src: ${src}`);
const q = new URL(src, base).searchParams;
check("iframe url params", q.get("country") === "Thailand" && q.get("challengeLevel") === "155" && q.get("gameNumber") === "3" && q.get("stage") === "1" && q.get("points") === "0" && q.get("bundle") === "/bundles/engEnglish4.alphatiles");
await page.waitForTimeout(800);
await page.screenshot({ path: `${out}/5-game.png` });

if (!realPlayer) {
  await page.frameLocator("iframe").locator("#p").click();
  await page.frameLocator("iframe").locator("#x").click();
} else {
  log.push("real player: waiting up to 20s for a game to show; exit not simulated");
  await page.waitForTimeout(3000);
  await page.screenshot({ path: `${out}/5b-game.png` });
  await page.evaluate(() => window.postMessage({}, "*"));
}
if (!realPlayer) {
  await page.locator(".door-grid").waitFor();
  check("back on doors after exit", true);
  check("points shown 25", (await page.locator(".points b").innerText()) === "25");
  check("door 3 in process", (await page.locator('.door[data-door="3"]').getAttribute("data-style")) === "inProcess");
  await page.reload();
  await page.locator(".lang-card", { hasText: "English" }).first().click();
  await page.locator(".door-grid").waitFor();
  check("progress survives reload, active player remembered", (await page.locator(".points b").innerText()) === "25");
  await page.screenshot({ path: `${out}/6-doors-after.png` });
  await page.locator('.door[data-door="3"]').click();
  const s2 = new URL(await page.locator("iframe").getAttribute("src"), base).searchParams;
  check("reopened door passes saved state", s2.get("points") === "25" && s2.get("trackerCount") === "3");
}

await page.setViewportSize({ width: 390, height: 780 });
await page.goto(base);
await page.locator(".lang-card", { hasText: "Me" }).first().click().catch(() => log.push("no Me language card"));
await page.waitForTimeout(500);
await page.screenshot({ path: `${out}/7-mobile.png` });
await page.setViewportSize({ width: 1100, height: 900 });
await page.goto(base);
const cards = await page.locator(".lang-card").allInnerTexts();
log.push(`language cards: ${JSON.stringify(cards)}`);
await page.locator(".lang-card").nth(1).click();
await page.getByText("Who is playing?").waitFor();
await page.screenshot({ path: `${out}/8-second-language-players.png` });

fs.writeFileSync(`${out}.log`, log.join("\n"));
console.log(log.join("\n"));
await browser.close();

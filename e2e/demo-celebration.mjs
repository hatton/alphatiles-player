// Plays Peru's twelfth round in the demo and checks the celebration, its sound, the door that opens
// after it and the saved progress. Exits with 1 when a check fails.
// Usage: node e2e/demo-celebration.mjs <baseUrl> <outDir>
import { chromium } from "@playwright/test";
import fs from "node:fs";
const [base, out] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1100, height: 900 } });
const log = [];
p.on("pageerror", (e) => log.push(`FAIL: pageerror: ${e.message}`));
const path = () => new URL(p.url()).pathname + new URL(p.url()).search;
const check = (name, ok) => log.push(`${ok ? "PASS" : "FAIL"}: ${name} (at ${path()})`);
const game = () => p.frameLocator("iframe");

// Records the sounds that start, in the page and in the player's frame.
const sounds = [];
await p.exposeFunction("soundStarted", (src) => void sounds.push(src));
await p.addInitScript(() => {
  const play = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () {
    this.addEventListener("playing", () => window.soundStarted(this.currentSrc), { once: true });
    return play.call(this);
  };
});

const saved = (name) => p.evaluate((name) => localStorage.getItem(`alphatiles:engEnglish4:player:1:${name}`), name);

/** Opens door 64 with these trackers and points already saved, and gives the right answer. */
async function playLastRound(trackers) {
  await p.goto(base);
  await p.evaluate((trackers) => {
    localStorage.clear();
    const save = (name, value) => localStorage.setItem(`alphatiles:engEnglish4:${name}`, String(value));
    save("active", 1);
    save("player:1:points", 30);
    save("player:1:door:64:points", 22);
    for (const [door, count] of Object.entries(trackers)) save(`player:1:door:${door}:trackers`, count);
  }, trackers);
  await p.goto(`${base}/lang/engEnglish4/games/64`);
  await game().locator("[data-testid=choice][data-correct=true]:enabled").click({ timeout: 30000 });
  sounds.length = 0;
  await game().getByTestId("celebration").waitFor({ timeout: 10000 });
}
const finished = (from, to) => Object.fromEntries(Array.from({ length: to - from + 1 }, (_, i) => [from + i, 12]));
const opens = async (door) => {
  await p.waitForURL(`**/games/${door}`, { timeout: 10000 }).catch(() => {});
  return path() === `/lang/engEnglish4/games/${door}`;
};

await playLastRound({ 64: 11 });
check("the twelfth tracker brings the celebration", true);
await p.screenshot({ path: `${out}/celebration.png` });
await p.waitForTimeout(500);
check("the celebration plays the final fanfare", sounds.some((s) => s.includes("correct_final")));
check("the next game is the next door, 65", await opens(65));
await game().getByTestId("game-number").waitFor({ timeout: 30000 });
check("that game starts with its own points", (await game().getByTestId("points").textContent()) === "0");
await p.screenshot({ path: `${out}/next-game.png` });
check("the twelve trackers are saved", (await saved("door:64:trackers")) === "12");
check("the points are saved for the game and added to the total", (await saved("door:64:points")) === "24" && (await saved("points")) === "32");
await game().getByTestId("home").click();
await p.locator(".door-grid").waitFor();
check("the menu shows the finished door as finished", (await p.locator('[data-door="64"]').getAttribute("data-style")) === "mastery");
check("the menu shows the total points", (await p.locator(".points b").textContent()) === "32");

await playLastRound({ 64: 11, ...finished(65, 66) });
check("finished doors are passed over: the next game is door 67", await opens(67));

await playLastRound({ 64: 11, ...finished(65, 90) });
check("after the last door it goes on from the first: the next game is door 1", await opens(1));

await playLastRound({ ...finished(1, 90), 64: 11 });
await p.locator(".door-grid").waitFor({ timeout: 10000 });
check("when every door is finished, the games menu returns", path().startsWith("/lang/engEnglish4/games?page="));

await playLastRound({ 64: 11 });
await game().getByTestId("celebration-home").click();
await p.locator(".door-grid").waitFor();
await p.waitForTimeout(3000);
check("the celebration's home button returns to the menu, which stays", path().startsWith("/lang/engEnglish4/games?page="));

await b.close();
fs.writeFileSync(`${out}.log`, log.join("\n") + "\n");
console.log(log.join("\n"));
process.exit(log.some((line) => line.startsWith("FAIL")) ? 1 : 0);

import { expect, type Page } from "@playwright/test";

export type PlayerMessage = { source: string; type: string; [k: string]: unknown };

/** Opens the player with a query string, recording the messages that it posts to its host. */
export async function open(page: Page, query: string) {
  await page.addInitScript(() => {
    (window as unknown as { events: unknown[] }).events = [];
    window.addEventListener("message", (e) => {
      if (e.data?.source === "alphatiles-player") (window as unknown as { events: unknown[] }).events.push(e.data);
    });
  });
  await page.goto(`/?${query}`);
}

export const events = (page: Page) => page.evaluate(() => (window as unknown as { events: PlayerMessage[] }).events);

export const ENGLISH = "bundle=/bundles/engEnglish4.alphatiles";
export const MEPHAA = "bundle=/bundles/tpxTeocuitlapa.alphatiles";

/** Waits until the round is won and its sounds are over, then goes on to the next round. */
export async function advance(page: Page) {
  const arrow = page.getByTestId("advance");
  await expect(arrow).toBeEnabled({ timeout: 20_000 });
  await arrow.click();
}

export const correctAnswers = async (page: Page, correct: boolean) =>
  (await events(page)).filter((e) => e.type === "answer" && e.correct === correct).length;

import { chromium } from "@playwright/test";
const [base, out] = process.argv.slice(2);
const b = await chromium.launch();
for (const [name, width] of [["wide", 1150], ["narrow", 420]]) {
  const p = await b.newPage({ viewport: { width, height: 900 } });
  await p.goto(base);
  await p.getByRole("button", { name: "About this prototype" }).click();
  await p.getByRole("heading", { name: "About this prototype" }).waitFor();
  await p.screenshot({ path: `${out}-${name}.png`, fullPage: true });
  await p.close();
}
await b.close();
console.log("ok");

// Takes screenshots to look at: bun e2e/shots.ts <folder>, with e2e/server.ts running
import { chromium, devices } from "@playwright/test";
const folder = process.argv[2];
const browser = await chromium.launch();
await Promise.all(
  [
    ["styled", "light", {}, "rich"],
    ["dark", "dark", {}, "rich"],
    ["dark", "dark-phone", devices["iPhone 14"], ""],
    ["styled", "light-phone", devices["iPhone 14"], "closed"],
  ].map(async ([path, name, device, text]) => {
    const page = await (await browser.newContext({ viewport: { width: 760, height: 800 }, ...(device as object) })).newPage();
    await page.goto(`http://localhost:4811/${path}`);
    await page.locator("button.launcher").click();
    if (text) {
      await page.getByRole("textbox").fill(text as string);
      await page.getByRole("button", { name: "Send" }).click();
    }
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `${folder}/${name}.png` });
  }),
);
await browser.close();

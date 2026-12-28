import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test.use({ baseURL: "http://localhost:4813" });

test("editing the tag changes the chat in the sample shop", async ({ page, isMobile }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/");
  const shop = page.frameLocator("#shop");
  const launcher = shop.locator("button.launcher");
  await expect(launcher).toBeVisible();
  // The chat is fixed inside its frame, so clicking it doesn't scroll the page to it
  const toShop = () =>
    page.locator("#shop").evaluate((frame) => frame.scrollIntoView({ block: "end", behavior: "instant" }));
  await toShop();
  // Opens by itself where there is room for it beside the shop
  if (isMobile) await launcher.click();
  await expect(shop.getByRole("dialog")).toBeVisible();
  await expect(shop.locator("h2")).toHaveText("Halden Cycles");

  await page.getByLabel("Title").fill("Bike help");
  await expect(shop.locator("h2")).toHaveText("Bike help");
  await page.getByLabel("Theme").selectOption("dark");
  await expect(shop.locator(".chat.dark")).toHaveCount(1);
  await page.getByLabel("Position").selectOption("bottom-left");
  await expect(shop.locator(".chat.left")).toHaveCount(1);
  const plum = page.getByRole("button", { name: "Plum" });
  await plum.click();
  await expect(plum).toHaveAttribute("aria-pressed", "true");
  await expect(launcher).toHaveCSS("background-color", "rgb(109, 46, 91)");

  await toShop();
  await shop.getByText("What does it cost?").click();
  await shop.getByRole("button", { name: "Send" }).click();
  await expect(shop.locator(".reply td").first()).toHaveText("Flat tyre");
  expect(errors).toEqual([]);
});

test("copies the tag as edited, safely quoted", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: async (text: string) => void ((window as any).copied = text) },
    });
  });
  await page.goto("/");
  await page.getByLabel("Title").fill('Tom "&" <Co>');
  await page.getByLabel("Greeting").fill("");
  await page.getByRole("button", { name: "Copy script tag" }).click();
  await expect(page.getByRole("status")).toContainText("Copied");
  const { src, data } = await page.evaluate(() => {
    const html = new DOMParser().parseFromString((window as any).copied, "text/html");
    const script = html.querySelector("script")!;
    return { src: script.getAttribute("src"), data: { ...script.dataset } };
  });
  expect(src).toBe("https://chatbot.vishkx.com/v1.js");
  expect(data).toEqual({
    endpoint: "/api/chat",
    title: 'Tom "&" <Co>',
    accent: "#1f5144",
    theme: "auto",
    position: "bottom-right",
  });
});

test("server examples switch by mouse and keyboard", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("tabpanel")).toContainText("express");
  await page.getByRole("tab", { name: "Python" }).click();
  await expect(page.getByRole("tabpanel")).toContainText("FastAPI");
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByRole("tab", { name: "Node" })).toBeFocused();
  await expect(page.getByRole("tabpanel")).toContainText("express");
});

test("fits the screen and passes the accessibility checks", async ({ page }) => {
  test.slow(); // Loads the page four times and checks it twice
  const look = async () => {
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(", ")}`)).toEqual([]);
  };
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const width of [320, 390, 860, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/");
    await expect(page.frameLocator("#shop").locator("button.launcher")).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  }
  await look();
  await page.emulateMedia({ reducedMotion: "reduce", colorScheme: "dark" });
  await expect(page.frameLocator("#shop").locator(".chat.dark")).toHaveCount(1);
  await look();
});

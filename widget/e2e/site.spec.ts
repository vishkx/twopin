import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test.use({ baseURL: "http://localhost:4813" });

const GITHUB = "https://api.github.com/repos/vishkx/twopin";
const starred = (count: number) => ({ json: { stargazers_count: count }, headers: { "access-control-allow-origin": "*" } });
// Never asks the real GitHub
test.beforeEach(({ page }) => page.route(GITHUB, (route) => route.fulfill(starred(1234))));

test("shows the GitHub stars once there are some", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#stars")).toHaveText("1.2K");
  await expect(page.getByRole("link", { name: "Star Twopin on GitHub 1.2K" })).toBeVisible();

  await page.evaluate(() => sessionStorage.clear());
  await page.route(GITHUB, (route) => route.fulfill(starred(0)));
  const asked = page.waitForResponse(GITHUB);
  await page.reload();
  await asked;
  await expect(page.getByRole("link", { name: "Star Twopin on GitHub" })).toBeVisible();
  await expect(page.locator("#stars")).toBeHidden();
});

test("the logo goes back to the start without loading the page again", async ({ page }) => {
  test.slow(); // Switches sites twice, which takes a busy computer a while
  await page.goto("/#settings");
  await page.evaluate(() => ((window as any).same = true));
  const shop = page.frameLocator("#shop");
  const logo = page.getByRole("link", { name: "Twopin", exact: true });
  await page.getByRole("button", { name: "Change the look" }).click();
  await page.getByLabel("Theme").selectOption("dark");
  await page.getByRole("button", { name: "Hotel" }).click();
  await expect(shop.locator("h1")).toHaveText("Rooms above the sea");

  await logo.click();
  await expect(page).toHaveURL("/");
  await expect(page.getByRole("button", { name: "Bike shop" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByLabel("Theme")).toHaveValue("auto");
  await expect(shop.locator("b").first()).toHaveText("Halden Cycles");
  await expect(page.locator("#shop")).toHaveCSS("opacity", "1");

  // With nothing to put back, the sample site is left alone
  await shop.locator("body").evaluate(() => ((window as any).same = true));
  await page.evaluate(() => scrollTo({ top: 900, behavior: "instant" }));
  await logo.evaluate((link: HTMLElement) => link.click());
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
  await page.waitForTimeout(500);
  expect(await shop.locator("body").evaluate(() => (window as any).same)).toBe(true);
  expect(await page.evaluate(() => (window as any).same)).toBe(true);
});

test("the demo plays a conversation on each sample site", async ({ page }) => {
  test.slow();
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/");
  const shop = page.frameLocator("#shop");
  // It takes its time, as a real one would
  const played = { timeout: 12_000 };
  await expect(shop.locator(".reply td").first()).toHaveText("Flat tyre", played);

  const hotel = page.getByRole("button", { name: "Hotel" });
  await hotel.click();
  await expect(hotel).toHaveAttribute("aria-pressed", "true");
  await expect(shop.locator("h1")).toHaveText("Rooms above the sea");
  await expect(shop.locator(".reply li").first()).toContainText("blue side door", played);
  await expect(shop.locator("button.launcher")).toHaveCSS("background-color", "rgb(39, 64, 139)");
  // Playing it never takes the visitor away from what they were doing
  expect(await page.evaluate(() => scrollY)).toBe(0);
  expect(errors).toEqual([]);
});

test("editing the tag changes the chat in the sample site", async ({ page }) => {
  test.slow(); // Many steps for a busy computer
  // Opens the chat, but leaves the talking to the visitor
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const shop = page.frameLocator("#shop");
  await expect(shop.getByRole("dialog")).toBeVisible();
  await expect(shop.locator("h2")).toHaveText("Halden Cycles");

  await page.getByRole("button", { name: "Change the look" }).click();
  await page.getByLabel("Title").fill("Bike help");
  await expect(shop.locator("h2")).toHaveText("Bike help");
  // The chat matches the site around it
  await expect(shop.locator("h2")).toHaveCSS("font-family", /^"?Geist Variable/);
  await page.getByLabel("Font").selectOption("system-ui");
  await expect(shop.locator("h2")).toHaveCSS("font-family", "system-ui");
  await page.getByLabel("Theme").selectOption("dark");
  await expect(shop.locator(".chat.dark")).toHaveCount(1);
  await page.getByLabel("Position").selectOption("bottom-left");
  await expect(shop.locator(".chat.left")).toHaveCount(1);
  const plum = page.getByRole("button", { name: "Plum" });
  await plum.click();
  await expect(plum).toHaveAttribute("aria-pressed", "true");
  await expect(shop.locator("button.launcher")).toHaveCSS("background-color", "rgb(109, 46, 91)");

  // The chat is fixed inside its frame, so clicking it doesn't scroll the page to it
  await page.locator("#shop").evaluate((frame) => frame.scrollIntoView({ block: "end", behavior: "instant" }));
  await shop.getByText("What does a repair cost?").click();
  await shop.getByRole("button", { name: "Send" }).click();
  await expect(shop.locator(".reply td").first()).toHaveText("Flat tyre");
});

test("copies the tag as edited, safely quoted", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: async (text: string) => void ((window as any).copied = text) },
    });
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Change the look" }).click();
  await page.getByLabel("Title").fill('Tom "&" <Co>');
  await page.getByLabel("Greeting").fill("");
  await page.getByRole("button", { name: "Copy script tag" }).click();
  await expect(page.getByRole("status")).toContainText("Copied");
  const { src, data } = await page.evaluate(() => {
    const html = new DOMParser().parseFromString((window as any).copied, "text/html");
    const script = html.querySelector("script")!;
    return { src: script.getAttribute("src"), data: { ...script.dataset } };
  });
  expect(src).toBe("https://twopin.vishkx.com/v1.js");
  expect(data).toEqual({
    endpoint: "/api/chat",
    title: 'Tom "&" <Co>',
    accent: "#1f5144",
    font: "inherit",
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
    await expect(page.frameLocator("#shop").getByRole("dialog")).toBeVisible();
    await page.getByRole("button", { name: "Change the look" }).click();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  }
  await look();
  await page.emulateMedia({ reducedMotion: "reduce", colorScheme: "dark" });
  await expect(page.frameLocator("#shop").locator(".chat.dark")).toHaveCount(1);
  await look();
});

test("the first screen fills a big monitor", async ({ page, isMobile }) => {
  test.skip(isMobile, "A monitor");
  await page.setViewportSize({ width: 1905, height: 959 });
  await page.goto("/");
  const { bottom, width } = await page.evaluate(() => ({
    bottom: document.querySelector(".hero")!.getBoundingClientRect().bottom,
    width: document.querySelector(".hero .in")!.clientWidth,
  }));
  expect(bottom).toBeGreaterThanOrEqual(959);
  expect(width).toBeGreaterThan(1600);
});

test("copies only what the tag shows until the look is changed", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: async (text: string) => void ((window as any).copied = text) },
    });
  });
  const copied = async () => {
    await page.getByRole("button", { name: "Copy script tag" }).click();
    return page.evaluate(() => (window as any).copied);
  };
  await page.goto("/");
  await page.getByLabel("Your chat address").fill("/chat");
  expect(await copied()).toBe('<script async src="https://twopin.vishkx.com/v1.js"\n  data-endpoint="/chat"></script>');
  const look = page.getByRole("button", { name: "Change the look" });
  await look.click();
  expect(await copied()).toContain('data-title="Halden Cycles"');
  await page.getByLabel("Theme").selectOption("dark");
  await look.click();
  expect(await copied()).toContain('data-theme="dark"');
});

test("the plug stays in the sample site, and links in the header show focus", async ({ page, isMobile }) => {
  test.skip(isMobile, "Side by side on wide screens only");
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const [width, height] of [[1280, 650], [1519, 742], [1905, 959]]) {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    const pins = () =>
      page.evaluate(() => {
        const tag = document.querySelector(".tag")!;
        const box = tag.getBoundingClientRect();
        const [a, b] = ["::before", "::after"].map((pin) => box.top + parseFloat(getComputedStyle(tag, pin).top));
        return { a, b, middle: box.top + box.height / 2, end: document.querySelector(".win")!.getBoundingClientRect().bottom };
      });
    // In the middle of the closed tag
    const closed = await pins();
    expect(Math.abs((closed.a + closed.b + 14) / 2 - closed.middle)).toBeLessThan(8);
    await page.getByRole("button", { name: "Change the look" }).click();
    const opened = await pins();
    expect(opened.b + 14).toBeLessThan(opened.end - 20);
  }
  const logo = page.getByRole("link", { name: "Twopin", exact: true });
  await page.keyboard.press("Shift+Tab");
  await logo.focus();
  await expect(logo).toHaveCSS("outline-color", "rgb(255, 255, 255)");
});

test("the chat leaves the words of the sample site readable", async ({ page, isMobile }) => {
  test.skip(isMobile, "The chat fills a phone");
  test.slow(); // Loads five sample sites
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1121, height: 800 });
  await page.goto("/");
  const shop = page.frameLocator("#shop");
  const covered = () =>
    shop.locator("body").evaluate((body) => {
      const chat = body.querySelector("chat-widget")!.shadowRoot!.querySelector("[role=dialog]")!.getBoundingClientRect();
      return ["b", "h1"].filter((name) => {
        const range = document.createRange();
        range.selectNodeContents(body.querySelector(name)!);
        const text = range.getBoundingClientRect();
        return text.right > chat.left && text.left < chat.right;
      });
    });
  for (const [name, title] of [["Record shop", "Nightjar Records"], ["Hotel", "Casa Maré"], ["Pottery studio", "Kiln Street"], ["Bike shop", "Halden Cycles"]]) {
    await page.getByRole("button", { name }).click();
    await expect(shop.locator("b").first()).toHaveText(title);
    await expect(shop.getByRole("dialog")).toBeVisible();
    await expect.poll(covered, name).toEqual([]);
  }
  await page.getByRole("button", { name: "Change the look" }).click();
  await page.getByLabel("Position").selectOption("bottom-left");
  await expect(shop.locator(".chat.left")).toHaveCount(1);
  await expect.poll(covered).toEqual([]);
});

test("picking the sample site that is already there leaves its chat alone", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const shop = page.frameLocator("#shop");
  await expect(shop.getByRole("dialog")).toBeVisible();
  await shop.locator("body").evaluate(() => ((window as any).same = true));
  await page.getByRole("button", { name: "Bike shop" }).click();
  await page.waitForTimeout(500);
  expect(await shop.locator("body").evaluate(() => (window as any).same)).toBe(true);
});

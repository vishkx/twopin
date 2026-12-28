import { expect, test, type Page } from "@playwright/test";
import { ask, box, launcher, openChat, panel, replies } from "./helpers";

/** Sizes and styles that a page must not be able to change */
const looks = (page: Page) =>
  page.locator("chat-widget").evaluate((host) => {
    const root = host.shadowRoot!;
    return [".launcher", ".panel", "h2", "textarea", ".question", ".reply p", ".note"].map((name) => {
      const element = root.querySelector(name)!;
      const { x, y, width, height } = element.getBoundingClientRect();
      const s = getComputedStyle(element);
      return [name, x, y, width, height, s.fontSize, s.fontFamily, s.letterSpacing, s.textTransform, s.color, s.backgroundColor, s.opacity, s.lineHeight, s.padding].join(" ");
    });
  });

test("looks the same on a page with aggressive styles", async ({ page }) => {
  // Fades would be measured half-way
  await page.emulateMedia({ reducedMotion: "reduce" });
  const seen = [];
  for (const path of ["/plain", "/hostile"]) {
    await page.goto("about:blank");
    await openChat(page, path);
    if (path === "/hostile") await page.getByRole("button", { name: "New chat" }).click();
    await ask(page, "hello");
    await expect(page.getByRole("button", { name: "Copy reply" })).toBeVisible();
    seen.push(await looks(page));
  }
  expect(seen[1]).toEqual(seen[0]);
});

for (const path of ["/csp", "/amd", "/nocharset"]) {
  test(`works on ${path}`, async ({ page }) => {
    const problems: string[] = [];
    page.on("console", (m) => m.type() === "error" && problems.push(m.text()));
    page.on("pageerror", (e) => problems.push(e.message));
    await openChat(page, path);
    await ask(page, "rich");
    await expect(replies(page).locator("table")).toBeVisible();
    // Styled, not only present
    await expect(launcher(page)).toHaveCSS("position", "fixed");
    await expect(panel(page)).toHaveCSS("display", "flex");
    expect(problems.filter((p) => !/favicon/.test(p))).toEqual([]);
  });
}

test("adding the script twice gives one chat", async ({ page }) => {
  await openChat(page, "/twice");
  await page.waitForTimeout(200);
  await expect(page.locator("chat-widget")).toHaveCount(1);
});

test("without an endpoint it stays away and says why", async ({ page }) => {
  const message = page.waitForEvent("console", (m) => m.type() === "error" && m.text().includes("data-endpoint"));
  await page.goto("/none");
  await message;
  await expect(page.locator("chat-widget")).toHaveCount(0);
});

test("survives a page that swaps its content", async ({ page }) => {
  await openChat(page);
  await ask(page, "hello");
  await expect(replies(page)).toHaveText("You said: hello");
  await page.evaluate(() => {
    document.body.innerHTML = "<h1>Next page</h1>";
  });
  await expect(replies(page)).toHaveText("You said: hello");
  await page.evaluate(() => {
    const body = document.createElement("body");
    document.body.replaceWith(body);
  });
  await expect(replies(page)).toHaveText("You said: hello");
  await page.evaluate(() => {
    document.body.innerHTML = "";
  });
  await expect(replies(page)).toHaveText("You said: hello");
});

test("typing doesn't trigger the page's shortcuts", async ({ page }) => {
  await openChat(page, "/keys");
  await box(page).click();
  await page.evaluate("pressed=''");
  await box(page).pressSequentially("abc");
  await expect(box(page)).toHaveValue("abc");
  expect(await page.evaluate("pressed")).toBe("");
});

test("right-to-left pages mirror the chat", async ({ page }) => {
  await openChat(page, "/rtl");
  await ask(page, "hello");
  const send = (await page.getByRole("button", { name: "Send" }).boundingBox())!;
  const log = (await page.locator(".log").boundingBox())!;
  expect(send.x).toBeLessThan(log.x + log.width / 2);
  const question = (await page.locator(".question").boundingBox())!;
  expect(question.x - log.x).toBeLessThan(40);
});

test("says so when the chat can't load, then recovers", async ({ page }) => {
  await page.route("**/v1/core.js*", (route) => route.abort());
  await page.goto("/plain");
  await launcher(page).click();
  await expect(page.getByRole("alert")).toContainText("couldn't load");
  await page.unroute("**/v1/core.js*");
  await launcher(page).click();
  await expect(panel(page)).toBeVisible();
  await expect(page.getByRole("alert")).toHaveCount(0);
});

test("replies stay readable when the Markdown part can't load", async ({ page }) => {
  await page.route("**/v1/markdown.js*", (route) => route.abort());
  await openChat(page);
  await ask(page, "hello");
  await expect(replies(page)).toHaveText("You said: hello");
});

test("stays through many page changes", async ({ page }) => {
  test.slow();
  await openChat(page);
  for (let i = 0; i < 4; i++) {
    await page.evaluate(async () => {
      for (let n = 0; n < 15; n++) {
        document.body.replaceWith(document.createElement("body"));
        await new Promise((done) => setTimeout(done));
      }
    });
    await page.waitForTimeout(1050);
  }
  await expect(panel(page)).toBeVisible();
});

test("a reply with endless nesting doesn't lock the visitor out", async ({ page }) => {
  await openChat(page);
  await ask(page, "nested");
  await expect(replies(page)).toContainText(">>>>");
  await openChat(page);
  await expect(replies(page)).toContainText(">>>>");
});

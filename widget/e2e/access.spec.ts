import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { ask, box, launcher, openChat, panel, replies } from "./helpers";

const STATES: Record<string, (page: Page) => Promise<void>> = {
  closed: async () => {},
  empty: async () => {},
  reply: async (page) => {
    await ask(page, "rich");
    await expect(page.getByRole("button", { name: "Copy reply" })).toBeVisible();
  },
  error: async (page) => {
    await ask(page, "closed");
    await expect(page.getByRole("alert")).toBeVisible();
  },
  waiting: async (page) => {
    await ask(page, "never");
    await expect(page.getByRole("button", { name: "Stop" })).toBeVisible();
  },
};
for (const path of ["/styled", "/dark"]) {
  for (const [name, prepare] of Object.entries(STATES)) {
    test(`no accessibility problems: ${name} on ${path}`, async ({ page }) => {
      // The scan alone can take a while in Firefox and Safari
      test.slow();
      if (name === "closed") {
        await page.goto(path);
        await expect(launcher(page)).toBeVisible();
      } else await openChat(page, path);
      await prepare(page);
      // Let fades finish, or their colours are measured half-way
      await page.waitForTimeout(350);
      const { violations } = await new AxeBuilder({ page }).include("chat-widget").analyze();
      expect(violations.map((v) => `${v.id} ${v.nodes.map((n) => n.target)}`)).toEqual([]);
    });
  }
}

test("focus moves in, and Escape brings it back", async ({ page, hasTouch }) => {
  await openChat(page);
  await expect(hasTouch ? panel(page) : box(page)).toBeFocused();
  await box(page).focus();
  await page.keyboard.press("Escape");
  await expect(panel(page)).toBeHidden();
  await expect(launcher(page)).toBeFocused();
  await expect(launcher(page)).toHaveAttribute("aria-expanded", "false");
});

test("opening from code leaves focus alone", async ({ page }) => {
  await page.goto("/plain");
  await expect(launcher(page)).toBeVisible();
  await page.evaluate(() => (window as any).ChatbotWidget.open());
  await expect(panel(page)).toBeVisible();
  expect(await page.evaluate(() => document.activeElement === document.body)).toBe(true);
});

test("a reply is announced once, when it is done", async ({ page }) => {
  await openChat(page);
  const log = page.getByRole("log");
  await ask(page, "slow");
  await expect(log).toHaveText("Replying");
  await expect(replies(page)).toContainText("You");
  await expect(log).toHaveText("Replying");
  await expect(log).toHaveText("You said: slow");
});

test("full screen on phones, beside the page on desktops", async ({ page, isMobile }) => {
  await openChat(page);
  const size = page.viewportSize()!;
  const area = (await panel(page).boundingBox())!;
  if (isMobile) {
    expect(area.width).toBe(size.width);
    await expect(panel(page)).toHaveAttribute("aria-modal", "true");
    await page.getByRole("button", { name: "Close chat" }).click();
    await expect(panel(page)).toBeHidden();
    expect(await page.evaluate(() => document.documentElement.style.overflow)).toBe("");
  } else {
    await page.waitForTimeout(300);
    expect((await panel(page).boundingBox())!.width).toBe(400);
    await expect(panel(page)).not.toHaveAttribute("aria-modal");
  }
});

test("Tab stays inside when the chat fills the screen", async ({ page, isMobile, browserName }) => {
  test.skip(!isMobile || browserName === "webkit", "Safari's Tab skips buttons by default");
  await openChat(page);
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press("Tab");
    expect(await page.evaluate(() => {
      const root = document.querySelector("chat-widget")!.shadowRoot!;
      return !!root.activeElement?.closest(".panel");
    })).toBe(true);
  }
});

test("nothing moves with reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openChat(page);
  await ask(page, "never");
  await expect(page.locator(".busy rect").first()).toHaveCSS("animation-name", "none");
});

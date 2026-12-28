import { expect, test } from "@playwright/test";
import { ask, box, launcher, openChat, panel, replies, status } from "./helpers";

test("asks and gets a streamed reply", async ({ page }) => {
  await openChat(page);
  await expect(page.getByText("Hi. How can I help?")).toBeVisible();
  await ask(page, "hello there");
  await expect(box(page)).toHaveValue("");
  await expect(replies(page)).toHaveText("You said: hello there");
  await expect(status(page)).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Send" })).toBeDisabled();
});

test("reads JSON and plain text replies", async ({ page }) => {
  await openChat(page);
  await ask(page, "json");
  await expect(replies(page).last()).toHaveText("From JSON");
  await ask(page, "plain");
  await expect(replies(page).last()).toHaveText("From text");
});

test("formats a reply and never runs its HTML", async ({ page }) => {
  await openChat(page);
  await ask(page, "rich");
  const reply = replies(page);
  await expect(reply.locator("table td").first()).toHaveText("Bowl");
  await expect(reply.locator("strong")).toHaveText("30 cm");
  await expect(reply.locator("pre")).toHaveText("const pot = 1;");
  await expect(reply.getByRole("link", { name: "Shop" })).toHaveAttribute("rel", /noopener/);
  await expect(reply).toContainText('<img src=x onerror="window.hacked=1">');
  await expect(reply.locator("img")).toHaveCount(0);
  expect(await page.evaluate("window.hacked")).toBeUndefined();
});

test("stops a reply and keeps its text", async ({ page }) => {
  await openChat(page);
  await ask(page, "drip");
  await expect(replies(page)).toContainText("Paragraph");
  await page.getByRole("button", { name: "Stop" }).click();
  await expect(status(page)).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Copy reply" })).toBeVisible();
  await expect(replies(page)).not.toContainText("Paragraph 30");
});

test("a reply that breaks keeps its text and can be tried again", async ({ page }, info) => {
  await openChat(page);
  await ask(page, `cut ${info.project.name}${info.repeatEachIndex}${info.retry}`);
  await expect(page.getByRole("alert")).toContainText("Something went wrong");
  await expect(replies(page)).toHaveText("You said:");
  await expect(panel(page)).not.toContainText("secret detail");
  await page.getByRole("alert").getByRole("button", { name: "Try again" }).click();
  await expect(replies(page)).toContainText("You said: cut");
  await expect(replies(page)).toHaveCount(1);
});

test("shows the API's own short error", async ({ page }) => {
  await openChat(page);
  await ask(page, "closed");
  await expect(page.getByRole("alert")).toContainText("We are closed today.");
});

test("offline: the message goes back in the box", async ({ page }) => {
  await openChat(page);
  await page.route("**/api/chat", (route) => route.abort());
  await ask(page, "hello");
  await expect(page.getByRole("alert")).toContainText("back in the box");
  await expect(box(page)).toHaveValue("hello");
  await page.unroute("**/api/chat");
  await page.getByRole("button", { name: "Send" }).click();
  await expect(replies(page)).toHaveText("You said: hello");
  await expect(page.getByRole("alert")).toHaveCount(0);
});

test("a reload keeps the chat, New chat clears it", async ({ page }) => {
  await openChat(page);
  await ask(page, "hello");
  await expect(page.getByRole("button", { name: "Copy reply" })).toBeVisible();
  await box(page).fill("draft");
  await openChat(page);
  await expect(replies(page)).toHaveText("You said: hello");
  await expect(box(page)).toHaveValue("draft");
  await page.getByRole("button", { name: "New chat" }).click();
  await expect(replies(page)).toHaveCount(0);
  await openChat(page);
  await expect(replies(page)).toHaveCount(0);
});

test("a reload during a reply offers to try again", async ({ page }) => {
  await openChat(page);
  await ask(page, "never");
  await expect(status(page)).toBeVisible();
  await openChat(page);
  await expect(page.getByText("The reply was interrupted.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
});

test("follows a long reply unless the visitor scrolls up", async ({ page }) => {
  await openChat(page);
  await ask(page, "long");
  await expect(replies(page)).toContainText("Paragraph 12 ");
  await page.locator(".log").evaluate((log) => (log.scrollTop = 0));
  const toEnd = page.getByRole("button", { name: "Scroll to bottom" });
  await expect(toEnd).toBeVisible();
  await expect(replies(page)).toContainText("Paragraph 30 ", { timeout: 15_000 });
  expect(await page.locator(".log").evaluate((log) => log.scrollTop)).toBe(0);
  await toEnd.click();
  await expect(toEnd).toHaveCount(0);
  await expect(page.getByText("Paragraph 30 ").first()).toBeInViewport();
});

test("a new question moves to the top", async ({ page }) => {
  await openChat(page);
  await ask(page, "long");
  await expect(page.getByRole("button", { name: "Copy reply" })).toBeVisible({ timeout: 15_000 });
  await ask(page, "short one");
  await expect(replies(page).last()).toHaveText("You said: short one");
  const log = (await page.locator(".log").boundingBox())!;
  const question = (await page.locator(".question").last().boundingBox())!;
  expect(question.y - log.y).toBeLessThan(60);
  expect(question.y).toBeGreaterThanOrEqual(log.y);
});

test("suggestions fill the box without sending", async ({ page }) => {
  await openChat(page, "/styled");
  await page.getByRole("button", { name: "Find a pot" }).click();
  await expect(box(page)).toHaveValue("Find a pot");
  await expect(box(page)).toBeFocused();
  await expect(page.locator(".question")).toHaveCount(0);
});

test("uploads files and refuses the wrong kind", async ({ page }) => {
  await openChat(page, "/styled");
  const picker = page.locator("input[type=file]");
  await picker.setInputFiles([
    { name: "a.txt", mimeType: "text/plain", buffer: Buffer.from("hi") },
    { name: "b.exe", mimeType: "application/x-msdownload", buffer: Buffer.from("no") },
  ]);
  await expect(page.locator(".uploads li.done")).toHaveCount(1);
  await expect(page.getByRole("alert")).toContainText("Only images");
  const request = page.waitForRequest("**/api/chat");
  await page.getByRole("button", { name: "Send" }).click();
  expect((await request).postDataJSON().messages[0].files).toEqual([
    { url: "http://localhost:4811/files/a.txt", name: "a.txt", type: "text/plain", size: 2 },
  ]);
  await expect(page.locator(".question").getByRole("link", { name: "a.txt" })).toBeVisible();
});

test("Enter sends with a keyboard and makes a new line on touch", async ({ page, hasTouch }) => {
  await openChat(page);
  await box(page).fill("one");
  await box(page).press("Shift+Enter");
  await box(page).press("Enter");
  if (hasTouch) await expect(box(page)).toHaveValue("one\n\n");
  else await expect(replies(page)).toContainText("You said: one");
});

test("the page can control the chat", async ({ page }) => {
  await page.goto("/plain");
  await expect(launcher(page)).toBeVisible();
  await page.evaluate(() => {
    const w = window as any;
    w.seen = [];
    for (const name of ["ready", "open", "close", "message"]) {
      w.ChatbotWidget.on(name, (d: any) => w.seen.push(d?.text ? `${name}:${d.role}` : name));
    }
  });
  expect(await page.evaluate(() => (window as any).ChatbotWidget.send("hey"))).toBe(true);
  await expect(replies(page)).toHaveText("You said: hey");
  await expect(status(page)).toHaveCount(0);
  await page.evaluate(() => (window as any).ChatbotWidget.update({ title: "New name", theme: "dark" }));
  await expect(page.getByRole("heading", { name: "New name" })).toBeVisible();
  await page.evaluate(() => (window as any).ChatbotWidget.close());
  await expect(panel(page)).toBeHidden();
  expect(await page.evaluate("seen")).toEqual(["ready", "open", "message:user", "message:assistant", "close"]);
  await page.evaluate(() => (window as any).ChatbotWidget.destroy());
  await expect(page.locator("chat-widget")).toHaveCount(0);
  expect(await page.evaluate("window.ChatbotWidget")).toBeUndefined();
});

test("a page's own handler replaces the endpoint", async ({ page }) => {
  await openChat(page, "/handler");
  await ask(page, "x");
  await expect(replies(page)).toHaveText("Handmade 1");
});

test("the microphone stops when the chat closes or the visitor types", async ({ page }) => {
  await page.addInitScript(() => {
    (window as any).listening = 0;
    (window as any).SpeechRecognition = class {
      start() {
        (window as any).listening++;
      }
      abort() {
        (window as any).listening--;
      }
    };
  });
  await openChat(page);
  const mic = page.getByRole("button", { name: "Speak" });
  await mic.click();
  await expect(mic).toHaveAttribute("aria-pressed", "true");
  await box(page).fill("typed");
  await expect(mic).toHaveAttribute("aria-pressed", "false");
  await mic.click();
  await box(page).press("Escape");
  await expect(panel(page)).toBeHidden();
  await expect.poll(() => page.evaluate("listening")).toBe(0);
});

test("New chat drops files chosen for the old one", async ({ page }) => {
  await openChat(page, "/styled");
  await page
    .locator("input[type=file]")
    .setInputFiles({ name: "a.txt", mimeType: "text/plain", buffer: Buffer.from("hi") });
  await expect(page.locator(".uploads li.done")).toHaveCount(1);
  await page.getByRole("button", { name: "New chat" }).click();
  await expect(page.locator(".uploads")).toHaveCount(0);
});

test("the sign that a reply is coming can be seen in any accent", async ({ page }) => {
  await openChat(page);
  await ask(page, "never");
  for (const [theme, accent] of [["dark", "#27408b"], ["dark", "#000"], ["light", "#ffe14d"], ["light", "#fff"], ["dark", "#0002"]]) {
    await page.evaluate((look) => (window as any).ChatbotWidget.update(look), { theme, accent });
    const contrast = await status(page).locator("rect").first().evaluate((bar) => {
      const context = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
      const light = (color: string) => {
        context.fillStyle = color;
        context.fillRect(0, 0, 1, 1);
        const [r, g, b] = Array.from(context.getImageData(0, 0, 1, 1).data).map((x) => {
          const c = x / 255;
          return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
        });
        return 0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05;
      };
      // The bar second, so a see-through one is mixed with what is behind it
      const [a, b] = [light(getComputedStyle(bar.closest(".panel")!).backgroundColor), light(getComputedStyle(bar).fill)];
      return Math.max(a, b) / Math.min(a, b);
    });
    expect(contrast, `${accent} on ${theme}`).toBeGreaterThan(3);
  }
});

test("a removed file is never uploaded, and none are after the chat is gone", async ({ page }) => {
  const seen: string[] = [];
  let release = () => {};
  const held = new Promise<void>((done) => (release = done));
  await page.route("**/api/upload", async (route) => {
    seen.push(/filename="([^"]+)"/.exec(route.request().postDataBuffer()!.toString())![1]);
    await held;
    await route.fulfill({ json: { url: "/files/x" } }).catch(() => {});
  });
  const pick = async (...names: string[]) =>
    page
      .locator("input[type=file]")
      .setInputFiles(names.map((name) => ({ name, mimeType: "text/plain", buffer: Buffer.from("x") })));
  await openChat(page, "/styled");
  await pick("a.txt", "b.txt", "c.txt", "d.txt");
  await expect.poll(() => seen).toEqual(["a.txt"]);
  await page.getByRole("button", { name: "Remove b.txt" }).click();
  // Removing the one on its way ends it, so the next can start
  await page.getByRole("button", { name: "Remove a.txt" }).click();
  await expect.poll(() => seen).toEqual(["a.txt", "c.txt"]);
  await page.evaluate(() => (window as any).ChatbotWidget.destroy());
  release();
  await page.waitForTimeout(300);
  expect(seen).toEqual(["a.txt", "c.txt"]);
});

test("an upload answer without an address counts as failed", async ({ page }) => {
  await openChat(page, "/styled");
  for (const [i, json] of [{}, { url: "" }, { url: { a: 1 } }].entries()) {
    await page.route("**/api/upload", (route) => route.fulfill({ json }));
    await page
      .locator("input[type=file]")
      .setInputFiles({ name: "a.txt", mimeType: "text/plain", buffer: Buffer.from("hi") });
    await expect(page.locator(".uploads li.failed")).toHaveCount(i + 1);
  }
});

test("the microphone stops when the page switches voice off", async ({ page }) => {
  await page.addInitScript(() => {
    (window as any).listening = 0;
    (window as any).SpeechRecognition = class {
      start() {
        (window as any).listening++;
      }
      abort() {
        (window as any).listening--;
      }
    };
  });
  await openChat(page);
  await page.getByRole("button", { name: "Speak" }).click();
  await expect.poll(() => page.evaluate("listening")).toBe(1);
  await page.evaluate(() => (window as any).ChatbotWidget.update({ voice: false }));
  await expect.poll(() => page.evaluate("listening")).toBe(0);
});

test("a Content-Type meant for messages doesn't break uploads", async ({ page }) => {
  await page.addInitScript(() => {
    (window as any).ChatbotConfig = { headers: { "Content-Type": "application/json", "X-A": "1" } };
  });
  await openChat(page, "/styled");
  const request = page.waitForRequest("**/api/upload");
  await page
    .locator("input[type=file]")
    .setInputFiles({ name: "a.txt", mimeType: "text/plain", buffer: Buffer.from("hi") });
  const headers = (await request).headers();
  expect(headers["content-type"]).toMatch(/^multipart\/form-data; boundary=/);
  expect(headers["x-a"]).toBe("1");
  await expect(page.locator(".uploads li.done")).toHaveCount(1);
});

import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { ask, box, launcher, openChat, panel, replies, status } from "./helpers";

const keyOf = (info: TestInfo) => `${info.project.name}-${info.testId}-${info.retry}`;
const open = (page: Page, info: TestInfo, name = "plain") => openChat(page, `/embed/${name}/${keyOf(info)}`);
const sent = async (page: Page, info: TestInfo): Promise<any[]> =>
  (await page.request.get(`/log/${keyOf(info)}`)).json();
const questions = (page: Page) => page.locator(".question > div");

test("sends what the old widget sent", async ({ page }, info) => {
  await open(page, info);
  await ask(page, "hi");
  await expect(replies(page)).toHaveText("You said: hi");
  const [history, chat, ...rest] = await sent(page, info);
  const session = chat.body.data.session_id;
  expect(session).toMatch(/^[\da-f]{8}$/);
  expect(history).toEqual({ method: "GET", path: `/${session}/chat_history`, token: "T", auth: null, xsrf: null });
  expect(chat).toEqual({
    method: "POST",
    path: "",
    token: "T",
    auth: null,
    xsrf: null,
    body: { data: { session_id: session, message: "hi", extra_details: { files: [] } } },
  });
  expect(rest).toEqual([]);
});

test("sends the site's own check along", async ({ page, context }, info) => {
  await context.addCookies([{ name: "XSRF-TOKEN", value: "a%3Db", url: "http://localhost:4811" }]);
  await open(page, info);
  await ask(page, "hi");
  await expect(replies(page)).toHaveText("You said: hi");
  expect((await sent(page, info)).map((r) => r.xsrf)).toEqual(["a=b", "a=b"]);
});

test("New chat during uploads leaves the other files out", async ({ page }, info) => {
  await open(page, info, "slowly");
  const file = (name: string) => ({ name, mimeType: "text/plain", buffer: Buffer.from("x") });
  await page.locator("input[type=file]").setInputFiles([file("a.txt"), file("b.txt")]);
  await expect(page.locator(".uploads li")).toHaveCount(2);
  await page.getByRole("button", { name: "New chat" }).click();
  await page.waitForTimeout(3500);
  expect((await sent(page, info)).filter((r) => r.file).map((r) => r.file)).toEqual(["a.txt"]);
});

test("uploads any of the old file types, one by one", async ({ page }, info) => {
  await open(page, info);
  const file = (name: string, mimeType: string) => ({ name, mimeType, buffer: Buffer.from("x") });
  await page.locator("input[type=file]").setInputFiles([
    file("a.docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"),
    file("b.mp3", "audio/mpeg"),
    file("bad.txt", "text/plain"),
  ]);
  await expect(page.locator(".uploads .failed")).toHaveCount(1);
  await expect(page.locator(".uploads .done")).toHaveCount(2);
  // A message needs text, as before
  await expect(page.getByRole("button", { name: "Send" })).toBeDisabled();
  await ask(page, "files");
  await expect(replies(page)).toHaveText("You said: files");
  const all = await sent(page, info);
  const chat = all[all.length - 1];
  expect(all[1]).toMatchObject({
    path: `/${chat.body.data.session_id}/file_upload`,
    auth: "Bearer T",
    file: "a.docx",
  });
  expect(chat.body.data.extra_details.files).toEqual([
    {
      url: "/files/a.docx",
      type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      name: "a.docx",
      size: 1,
    },
    { url: "/files/b.mp3", type: "audio/mpeg", name: "b.mp3", size: 1 },
  ]);
});

test("shows the server's history, also after a reload", async ({ page }, info) => {
  await open(page, info, "given");
  await expect(questions(page)).toHaveText(["When do you ship?"]);
  await expect(replies(page)).toHaveText(["We ship daily.", "Anything else?"]);
  await expect(page.locator(".reply b")).toHaveText("daily");
  await page.reload();
  await launcher(page).click();
  await expect(replies(page)).toHaveCount(2);
});

test("a question waits for slow history, and then follows it", async ({ page }, info) => {
  await open(page, info, "late");
  await ask(page, "hello");
  await expect(questions(page)).toHaveText(["When do you ship?", "hello"]);
  await expect(replies(page)).toHaveText(["We ship daily.", "Anything else?", "You said: hello"]);
});

test("without history the browser's own copy stays", async ({ page }, info) => {
  await open(page, info, "gone");
  await ask(page, "hello");
  await expect(replies(page)).toHaveText("You said: hello");
  await page.reload();
  await launcher(page).click();
  await expect(replies(page)).toHaveText("You said: hello");
  await expect(page.locator(".notice")).toHaveCount(0);
});

test("a reload keeps the session, New chat starts another", async ({ page }, info) => {
  await open(page, info);
  await ask(page, "one");
  await expect(replies(page)).toHaveText("You said: one");
  await page.reload();
  await launcher(page).click();
  await expect(replies(page)).toHaveText("You said: one");
  await page.getByRole("button", { name: "New chat" }).click();
  await ask(page, "again");
  await expect(replies(page)).toHaveText("You said: again");
  const chats = (await sent(page, info)).filter((r) => r.method === "POST").map((r) => r.body.data.session_id);
  expect(chats).toHaveLength(2);
  expect(chats[0]).not.toBe(chats[1]);
});

test("several texts are several replies, and none can be asked again", async ({ page }, info) => {
  await open(page, info);
  // Formatted, so the Markdown part is in
  await expect(page.locator("div.greeting")).toBeVisible();
  await ask(page, "two");
  await expect(replies(page)).toHaveText(["First one", "Second one"]);
  await expect(page.getByRole("button", { name: "Try again" })).toHaveCount(0);
  await expect(page.getByRole("log", { name: "Latest reply" })).toHaveText(/First one\s+Second one/);
});

for (const [text, shown] of [
  ["refused", "You need to sign in."],
  ["error", "Out of credit"],
  ["crash", "Something went wrong and the reply didn't arrive."],
]) {
  test(`says what went wrong: ${text}`, async ({ page }, info) => {
    await open(page, info);
    await ask(page, text);
    await expect(page.locator(".notice")).toContainText(shown);
  });
}

test("only a failed request can be tried again", async ({ page }, info) => {
  await open(page, info);
  await ask(page, "once");
  await page.locator(".notice").getByRole("button", { name: "Try again" }).click();
  await expect(replies(page)).toHaveText("You said: once");
  await ask(page, "slow");
  await expect(status(page)).toBeVisible();
  await page.getByRole("button", { name: "Stop" }).click();
  await expect(page.locator(".notice")).toHaveText("You stopped the reply.");
});

test("HTML replies keep their formatting and can't run anything", async ({ page }, info) => {
  await open(page, info);
  await ask(page, "html");
  const reply = replies(page).first();
  await expect(reply.locator("h3")).toHaveText("Pots");
  await expect(reply.locator("a")).toHaveCount(1);
  await expect(reply.locator("a")).toHaveAttribute("href", "tel:+123");
  await expect(reply.locator("img")).toHaveJSProperty("naturalWidth", 9);
  await expect(reply.locator("pre")).toHaveText("let a = 1;");
  await expect(reply.locator(".table td")).toHaveText("28 cm");
  await expect(reply.locator("script, iframe, style, svg:not([class^=icon])")).toHaveCount(0);
  // Only what we put there ourselves
  const kept = await reply.evaluate((e) =>
    Array.from(e.querySelectorAll("*:not(.code, .code *)")).flatMap((x) =>
      Array.from(x.attributes, (a) => (a.name === "class" ? `class=${a.value}` : a.name)),
    ),
  );
  expect([...new Set(kept)].sort()).toEqual(
    ["alt", "aria-label", "class=table", "href", "rel", "role", "src", "tabindex", "target"].sort(),
  );

  await ask(page, "mixed");
  const mixed = replies(page).nth(1);
  await expect(mixed.locator("b")).toHaveText("you");
  await expect(mixed.locator("strong")).toHaveText("bold");
  await expect(mixed.locator("ol li")).toHaveCount(2);
  await expect(mixed).toContainText("<MyTag>");
  await expect(mixed).toContainText('<iframe src="/plain">');

  await ask(page, "doc");
  await expect(replies(page).nth(2)).toHaveText("Page");
  await ask(page, "tags");
  await expect(replies(page).nth(3)).toHaveText("Thanks! under H2O Book");
  await ask(page, "tidy");
  await expect(replies(page).nth(4).locator("strong")).toHaveText("Sizes");
  await expect(replies(page).nth(4).locator("table td")).toHaveText("28 cm");
  await ask(page, "links");
  const links = replies(page).nth(5).locator("a");
  await expect(links).toHaveCount(4);
  expect(await links.evaluateAll((all) => all.map((a) => (a as HTMLAnchorElement).target))).toEqual(["", "", "_blank", "_blank"]);
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => (window as any).hacked)).toBeUndefined();
});

test("endless nesting stays readable", async ({ page }, info) => {
  await open(page, info);
  await ask(page, "nested");
  await expect(replies(page).first()).toContainText(">>>>");
  await ask(page, "deep");
  await expect(replies(page).nth(1)).toHaveText("end");
});

test("old settings, defaults and theme button", async ({ page }, info) => {
  await open(page, info, "bare");
  await expect(page.locator(".chat.dark.left")).toHaveCount(1);
  await expect(page.locator(".panel.lg")).toHaveCount(1);
  await expect(page.locator(".greeting strong")).toHaveText("Hello");
  await expect(page.locator(".greeting br")).toHaveCount(1);
  for (const name of ["Dark theme", "Attach files", "Speak"]) {
    await expect(page.getByRole("button", { name })).toHaveCount(0);
  }

  await page.emulateMedia({ colorScheme: "dark" });
  await open(page, info);
  await expect(page.locator(".chat.dark")).toHaveCount(0);
  await expect(page.locator(".greeting")).toHaveText("Hello! I'm the AI assistant. How can I help you today?");
  await expect(page.getByRole("button", { name: "Attach files" })).toBeVisible();
  const theme = page.getByRole("button", { name: "Dark theme" });
  await theme.click();
  await expect(page.locator(".chat.dark")).toHaveCount(1);
  await expect(theme).toHaveAttribute("aria-pressed", "true");
  await theme.click();
  await expect(page.locator(".chat.dark")).toHaveCount(0);
});

test("the config may come after the script", async ({ page }, info) => {
  await open(page, info, "after");
  await ask(page, "hi");
  await expect(replies(page)).toHaveText("You said: hi");
});

test("without an address it stays away and says why", async ({ page }) => {
  const said: string[] = [];
  page.on("console", (m) => said.push(m.text()));
  await page.goto("/embed/empty/x");
  await expect.poll(() => said.join(), { timeout: 9000 }).toContain("set api.url");
  await expect(launcher(page)).toHaveCount(0);
});

test("one chat, however often the scripts are added", async ({ page }, info) => {
  for (const name of ["twice", "both", "own"]) {
    await page.goto(`/embed/${name}/${keyOf(info)}`);
    await expect(launcher(page)).toBeVisible();
    await page.waitForLoadState("load");
    await page.waitForTimeout(300);
    await expect(launcher(page)).toHaveCount(1);
  }
});

test("the page can hide it, remove it and add it again", async ({ page }, info) => {
  await page.goto(`/embed/hidden/${keyOf(info)}`);
  await expect(page.locator("#chatbot-container")).toHaveCount(1);
  await expect(launcher(page)).toBeHidden();

  await open(page, info);
  await page.evaluate(() => document.getElementById("chatbot-container")!.remove());
  await page.waitForTimeout(300);
  await expect(launcher(page)).toHaveCount(0);
  await page.evaluate(() => {
    const script = document.createElement("script");
    script.src = document.querySelector<HTMLScriptElement>('script[src*="embed-chatbot"]')!.src;
    document.body.append(script);
  });
  await launcher(page).click();
  await expect(panel(page)).toBeVisible();
});

test("the page scrolls again when it hides or removes an open chat", async ({ page }, info) => {
  await page.setViewportSize({ width: 390, height: 700 });
  const overflow = () => page.evaluate(() => document.documentElement.style.overflow);
  for (const how of ["remove", "hide"]) {
    await open(page, info);
    expect(await overflow()).toBe("hidden");
    await page.evaluate((h) => {
      const host = document.getElementById("chatbot-container")!;
      if (h === "remove") host.remove();
      else host.style.display = "none";
    }, how);
    await expect.poll(overflow).toBe("");
  }
});

test("page styles don't leak in", async ({ page }, info) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const look = () =>
    page.evaluate(() => {
      const root = document.getElementById("chatbot-container")!.shadowRoot!;
      return ["h2", "textarea", ".note", ".launcher"].map((s) => {
        const c = getComputedStyle(root.querySelector(s)!);
        const { width, height } = root.querySelector(s)!.getBoundingClientRect();
        return [c.font, c.color, c.letterSpacing, c.textTransform, c.padding, c.backgroundColor, width, height];
      });
    });
  await open(page, info);
  const normal = await look();
  await open(page, info, "hostile");
  expect(await look()).toEqual(normal);
});

test("the original loader, kept by a browser, starts the new chat", async ({ page }, info) => {
  await page.route("https://unpkg.com/**", (r) => r.fulfill({ contentType: "text/javascript", body: "" }));
  await open(page, info, "loader");
  await expect(page.locator("#chatbot-container")).toHaveCount(1);
  await expect(replies(page)).toHaveCount(2);
  await expect(box(page)).toHaveCSS("border-top-width", "0px");
  await ask(page, "hi");
  await expect(replies(page).nth(2)).toHaveText("You said: hi");
});

test("the previous v1.js works with the new core", async ({ page }) => {
  await openChat(page, "/previous");
  await ask(page, "hi");
  await expect(replies(page)).toHaveText("You said: hi");
});

test("the old script also takes the new config", async ({ page }, info) => {
  await open(page, info, "fresh");
  await ask(page, "**hi**");
  await expect(replies(page).locator("strong")).toHaveText("hi");
});

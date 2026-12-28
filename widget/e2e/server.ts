// A website on 4811 that embeds the widget from another address, 4812
const SITE = 4811;
const CDN = 4812;
const SCRIPT = `http://localhost:${CDN}/v1.js`;

const LONG = Array.from({ length: 30 }, (_, i) => `Paragraph ${i + 1} of a long reply.`).join("\n\n");
const RICH =
  "## Pots\n\nUp to **30 cm**:\n\n- Low bowl\n- Tall pot\n\n| Pot | Size |\n|---|---|\n| Bowl | 28 cm |\n\n```js\nconst pot = 1;\n```\n\n[Shop](https://shop.test/) <img src=x onerror=\"window.hacked=1\">";

async function chat(request: Request): Promise<Response> {
  const { messages } = (await request.json()) as { messages: { content: string }[] };
  const text = messages[messages.length - 1].content;
  if (text === "json") return Response.json({ reply: "From JSON" });
  if (text === "plain") return new Response("From text");
  if (text === "nested") return Response.json({ reply: ">".repeat(10_000) });
  if (text === "closed") return Response.json({ error: "We are closed today." }, { status: 503 });
  const words = (text === "rich" ? RICH : text === "long" || text === "drip" ? LONG : `You said: ${text}`).split(/(?<= )/);
  const wait = text === "slow" ? 400 : text === "drip" ? 100 : 8;
  let sent = 0;
  return new Response(
    new ReadableStream({
      async pull(c) {
        if (text === "never") return new Promise(() => {});
        await Bun.sleep(wait);
        if (text.startsWith("cut") && sent === 2 && messages.length === 1 && !cut.has(text)) {
          cut.add(text);
          c.enqueue('data: {"error":{"message":"secret detail"}}\n\n');
          return c.close();
        }
        const word = words[sent++];
        if (word === undefined) {
          c.enqueue("data: [DONE]\n\n");
          return c.close();
        }
        c.enqueue(`data: ${JSON.stringify({ choices: [{ delta: { content: word } }] })}\n\n`);
      },
    }),
    { headers: { "content-type": "text/event-stream" } },
  );
}
const cut = new Set<string>();

const tag = (attributes = "") => `<script async src="${SCRIPT}" data-endpoint="/api/chat" ${attributes}></script>`;
const page = (body: string, head = "", html = 'lang="en"') =>
  `<!doctype html><html ${html}><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Site</title>${head}</head><body><main><h1>Site</h1><p style="height:2000px">Text</p></main>${body}</body></html>`;

const HOSTILE = `<style>
html{font-size:5px!important}
*{letter-spacing:4px!important;text-transform:uppercase;box-sizing:content-box!important;font-family:serif!important}
body{line-height:4;color:red;text-align:right;display:grid;gap:50px}
div:empty,chat-widget{display:none!important;opacity:.2!important;transform:scale(.5)!important;width:900px!important}
button,textarea,p,h2{background:lime!important;padding:40px!important}
</style>`;

/** The old widget's API. `log` holds every request, so tests can check the shapes sites rely on. */
const log: Record<string, unknown[]> = {};
const past: Record<string, { type: string; message: string | string[] }[]> = {
  full: [
    { type: "ai", message: ["<p>We ship <b>daily</b>.</p>", "Anything else?"] },
    { type: "human", message: "When do you ship?" },
  ],
};
const OLD_REPLIES: Record<string, string[]> = {
  two: ["First **one**", "Second one"],
  html: [
    '<h1>Pots</h1><p>Call <a href="tel:+123">us</a> or <a href="javascript:hacked=1" onclick="hacked=1">win</a></p><img src="/dot.svg" onerror="hacked=1" alt="Pot"><script>window.hacked=1</script><iframe srcdoc="<script>top.hacked=1</script>"></iframe><style>*{display:none}</style><svg onload="hacked=1"></svg><div onmouseover="hacked=1" style="position:fixed;inset:0" class="x">Box</div><pre><code class="language-js">let a = 1;</code></pre><table><tr><td>28 cm</td></tr></table>',
  ],
  mixed: ['Hi <b>you</b><br>**bold** <MyTag> <img src=x onerror="hacked=1">\n\n<iframe src="/plain"></iframe>\n\n1. one\n2. two'],
  tags: ["Thanks! <u>under</u> H<sub>2</sub>O <button>Book</button>"],
  tidy: ["**Sizes**\n\n<table>\n\n    <tr>\n\n        <td>28 cm</td>\n\n    </tr>\n\n</table>"],
  links: ['<a href="#top">Top</a> <a href="/pots">Pots</a> <a href="https://else.test/">Else</a> <a href="sms:1">Text us</a>'],
  doc: ["<!DOCTYPE html><!-- hi --><html><body><section><p>Page</p></section></body></html>"],
  nested: [">".repeat(10_000)],
  deep: ["<div>".repeat(5000) + "end"],
};
const waiting = new Set<string>();
async function oldApi(request: Request, path: string): Promise<Response> {
  const [, key, session, what] = path.split("/");
  const { method, headers } = request;
  const entry: Record<string, unknown> = {
    method,
    path: path.slice(key.length + 1),
    token: headers.get("token"),
    auth: headers.get("authorization"),
    xsrf: headers.get("x-xsrf-token"),
  };
  (log[key] ??= []).push(entry);
  if (what === "chat_history") {
    if (session === "gone") return new Response("Gone", { status: 500 });
    if (session === "late") await Bun.sleep(1500);
    const data = past[session === "late" ? "full" : key + session] ?? past[session] ?? [];
    return Response.json({ meta: { status: true }, data });
  }
  if (what === "file_upload") {
    if (session === "slowly") await Bun.sleep(2500);
    const file = (await request.formData()).get("file") as File;
    entry.file = file.name;
    if (file.name === "bad.txt") return Response.json({ meta: { status: false, message: "No" } });
    return Response.json({ meta: { status: true }, data: { url: `/files/${file.name}` } });
  }
  const { data } = (entry.body = (await request.json()) as any);
  if (data.message === "refused") return Response.json({ meta: { status: false, message: "You need to sign in." }, data: {} });
  if (data.message === "error") return Response.json({ meta: { status: true }, data: { error: "Out of credit", messages: [] } });
  if (data.message === "crash") return Response.json({ detail: "stack trace" }, { status: 500 });
  if (data.message === "slow") await Bun.sleep(3000);
  if (data.message.startsWith("once") && !waiting.has(key)) {
    waiting.add(key);
    return new Response("", { status: 502 });
  }
  const messages = OLD_REPLIES[data.message] ?? [`You said: ${data.message}`];
  (past[key + data.session_id] ??= []).unshift({ type: "ai", message: messages }, { type: "human", message: data.message });
  return Response.json({ meta: { status: true, message: "" }, data: { error: null, messages } });
}

const OLD = `http://localhost:${CDN}/sdk/embed-chatbot.js`;
const oldConfig = (key: string, more: object = {}, api: object = {}) =>
  `<script>window.ChatbotConfig=${JSON.stringify({ api: { url: `/old/${key}`, token: "T", ...api }, ...more })}</script>`;
const oldTag = (src = OLD) => `<script async src="${src}"></script>`;
/** Pages with the old embed: /embed/<page>/<key>. Each test has its own key. */
const OLD_PAGES: Record<string, (key: string) => string> = {
  plain: (key) => page(oldConfig(key) + oldTag()),
  given: (key) => page(oldConfig(key, {}, { sessionId: "full" }) + oldTag()),
  late: (key) => page(oldConfig(key, {}, { sessionId: "late" }) + oldTag()),
  slowly: (key) => page(oldConfig(key, {}, { sessionId: "slowly" }) + oldTag()),
  gone: (key) => page(oldConfig(key, {}, { sessionId: "gone" }) + oldTag()),
  bare: (key) =>
    page(
      oldConfig(key, {
        initialMessage: "**Hello**<br>there",
        position: "bottom-left",
        size: "lg",
        theme: { mode: "dark" },
        features: { toggleTheme: false, voiceInput: false, attachFiles: false },
      }) + oldTag(),
    ),
  after: (key) => page(`${oldTag()}<script>setTimeout(()=>{${oldConfig(key).slice(8, -9)}},700)</script>`),
  twice: (key) => page(oldConfig(key) + oldTag() + oldTag()),
  hidden: (key) => page(oldConfig(key) + oldTag(), "<style>#chatbot-container{display:none}</style>"),
  hostile: (key) => page(oldConfig(key) + oldTag(), HOSTILE.replace("div:empty,", "")),
  own: (key) => page('<div id="chatbot-container"></div>' + oldConfig(key) + oldTag()),
  both: (key) => page(oldConfig(key) + tag() + oldTag()),
  empty: () => page(oldTag()),
  fresh: () => page('<script>window.ChatbotConfig={endpoint:"/api/chat"}</script>' + oldTag()),
  loader: (key) => page(oldConfig(key, {}, { sessionId: "full" }) + oldTag(`http://localhost:${CDN}/original/embed-chatbot.js`)),
};

const PAGES: Record<string, () => Response | string> = {
  plain: () => page(tag()),
  styled: () =>
    page(tag('data-title="Fern" data-greeting="Hi. What are you planting?" data-suggestions="Find a pot|Track an order" data-accent="#ffa52b" data-upload-url="/api/upload"')),
  dark: () => page(tag('data-theme="dark" data-suggestions="Find a pot"')),
  hostile: () => page(tag(), HOSTILE),
  rtl: () => page(tag('data-title="مرحبا"'), "", 'lang="ar" dir="rtl"'),
  twice: () => page(tag() + tag()),
  previous: () => page(tag().replace("/v1.js", "/previous/v1.js")),
  none: () => page(`<script async src="${SCRIPT}"></script>`),
  amd: () => page(tag(), "<script>window.define=function(){};define.amd={}</script>"),
  keys: () => page(tag() + "<script>window.pressed='';document.addEventListener('keydown',e=>pressed+=e.key)</script>"),
  nocharset: () => page(tag()).replace('<meta charset="utf-8">', ""),
  handler: () =>
    page(`<script>window.ChatbotConfig={handler:async function*(m){yield "Hand";yield "made "+m.length}}</script><script async src="${SCRIPT}"></script>`),
  csp: () =>
    new Response(page(`<script nonce="n1" async src="${SCRIPT}" data-endpoint="/api/chat"></script>`).replace(/ style="[^"]*"/, ""), {
      headers: {
        "content-type": "text/html",
        "content-security-policy":
          "default-src 'none'; script-src 'nonce-n1' 'strict-dynamic'; connect-src 'self'; style-src 'self'; require-trusted-types-for 'script'",
      },
    }),
};

Bun.serve({
  port: SITE,
  idleTimeout: 60,
  async fetch(request) {
    const { pathname } = new URL(request.url);
    if (pathname === "/api/chat") return chat(request);
    if (pathname === "/api/upload") {
      const file = (await request.formData()).get("file") as File;
      return Response.json({ url: `http://localhost:${SITE}/files/${file.name}` });
    }
    if (pathname.startsWith("/old/")) return oldApi(request, pathname.slice(4));
    if (pathname.startsWith("/log/")) return Response.json(log[pathname.slice(5)] ?? []);
    if (pathname === "/dot.svg") {
      return new Response('<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"/>', { headers: { "content-type": "image/svg+xml" } });
    }
    if (pathname.startsWith("/embed/")) {
      const [name, key] = pathname.slice(7).split("/");
      return new Response(OLD_PAGES[name](key), { headers: { "content-type": "text/html" } });
    }
    const made = PAGES[pathname.slice(1)]?.();
    if (!made) return new Response("Not found", { status: 404 });
    return typeof made === "string" ? new Response(made, { headers: { "content-type": "text/html" } }) : made;
  },
});

Bun.serve({
  port: CDN,
  async fetch(request) {
    const { pathname } = new URL(request.url);
    // Stands in for the old build's styles, which would spoil the new widget if they stayed
    if (pathname.endsWith("chatbot.css")) {
      return new Response("*{border:9px solid red!important}", { headers: { "access-control-allow-origin": "*" } });
    }
    const path =
      pathname === "/previous/v1.js"
        ? "../e2e/fixtures/previous-v1.js"
        : pathname === "/original/embed-chatbot.js"
          ? "../e2e/fixtures/original-loader.js"
          : `../dist${pathname.replace("/previous/", "/").replace("/original/", "/sdk/")}`;
    const file = Bun.file(new URL(path, import.meta.url));
    if (!(await file.exists())) return new Response("Not found", { status: 404 });
    // No charset, as some hosts do
    return new Response(await file.arrayBuffer(), {
      headers: { "content-type": "text/javascript", "access-control-allow-origin": "*" },
    });
  },
});

// The demo site as it is hosted: the site and the widget side by side
Bun.serve({
  port: 4813,
  async fetch(request) {
    const { pathname } = new URL(request.url);
    for (const folder of ["../../site/dist", "../dist"]) {
      const file = Bun.file(new URL(folder + (pathname === "/" ? "/index.html" : pathname), import.meta.url));
      if (await file.exists()) return new Response(file);
    }
    return new Response("Not found", { status: 404 });
  },
});

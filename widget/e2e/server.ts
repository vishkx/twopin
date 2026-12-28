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

const PAGES: Record<string, () => Response | string> = {
  plain: () => page(tag()),
  styled: () =>
    page(tag('data-title="Fern" data-greeting="Hi. What are you planting?" data-suggestions="Find a pot|Track an order" data-accent="#ffa52b" data-upload-url="/api/upload"')),
  dark: () => page(tag('data-theme="dark" data-suggestions="Find a pot"')),
  hostile: () => page(tag(), HOSTILE),
  rtl: () => page(tag('data-title="مرحبا"'), "", 'lang="ar" dir="rtl"'),
  twice: () => page(tag() + tag()),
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
    const made = PAGES[pathname.slice(1)]?.();
    if (!made) return new Response("Not found", { status: 404 });
    return typeof made === "string" ? new Response(made, { headers: { "content-type": "text/html" } }) : made;
  },
});

Bun.serve({
  port: CDN,
  async fetch(request) {
    const file = Bun.file(new URL(`../dist${new URL(request.url).pathname}`, import.meta.url));
    if (!(await file.exists())) return new Response("Not found", { status: 404 });
    // No charset, as some hosts do
    return new Response(await file.arrayBuffer(), {
      headers: { "content-type": "text/javascript", "access-control-allow-origin": "*" },
    });
  },
});

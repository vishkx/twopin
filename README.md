# Twopin

Plug a chat into any website with one script tag. It talks to your own backend, so you choose the AI and keep the key.

**[Try the demo](https://twopin.vishkx.com)**

![The script tag beside a sample shop with the chat open](site/public/share.png)

## Quick start

Paste this before `</body>`:

```html
<script async src="https://twopin.vishkx.com/v1.js" data-endpoint="/api/chat"></script>
```

Then answer at that address. With Express and the OpenAI client:

```js
app.post("/api/chat", express.json(), async (req, res) => {
  const stream = await ai.chat.completions.create({
    model: "your-model",
    messages: req.body.messages,
    stream: true,
  });

  res.type("text/plain");
  for await (const part of stream) {
    res.write(part.choices[0]?.delta?.content ?? "");
  }
  res.end();
});
```

Anyone who can open your site can call this address. Limit how often it can be used before you go live.

## What's built in

- About 4 KB on page load. The rest (about 40 KB) waits until a visitor reaches for the chat.
- Your site's styles don't change how it looks, and it can't change your site
- Replies appear as they are written, with stop, retry and copy
- Lists, tables, links and code are formatted. HTML in a reply shows as text and never runs.
- The chat is still there after a reload
- File uploads and voice input
- Light and dark, right-to-left pages, full screen on phones, keyboard and screen reader support

It supports Safari 15.4 and later, and Chrome, Edge and Firefox from the last three years.

## Settings

Set these on the script tag as `data-...`, or without `data-` and in camelCase in `window.ChatbotConfig`.

| Attribute | Default | What it does |
|---|---|---|
| `data-endpoint` | | Your chat address. Required, unless you use a `handler`. |
| `data-title` | `Chat` | Name at the top of the chat |
| `data-greeting` | `Hi. How can I help?` | Shown before the first message |
| `data-suggestions` | | Up to four first questions, separated by `\|` |
| `data-accent` | black or white | Any CSS colour. Text on it turns dark or light by itself. |
| `data-font` | the device's own | Any CSS font, or `inherit` to match your site |
| `data-theme` | `auto` | `auto`, `light` or `dark` |
| `data-position` | `bottom-right` | `bottom-right` or `bottom-left` |
| `data-size` | `md` | `sm`, `md`, `lg`, `xl` or `full` |
| `data-upload-url` | | Turns on file uploads and says where they go |
| `data-voice` | `true` | `false` hides the microphone |
| `data-storage` | `tab` | Keep the chat for the `tab`, the `browser` or `none`. A kept chat ends after a week without use. |

Two more need code, so they only work in `window.ChatbotConfig`, set before the script tag:

```html
<script>
  window.ChatbotConfig = {
    endpoint: "/api/chat",
    // Extra headers, or a function that returns them. Visitors can see these, so never put a secret key here.
    headers: async () => ({ Authorization: `Bearer ${await getVisitorToken()}` }),
  };
</script>
```

If visitors sign in to your site, set `storage: "none"`. Otherwise the next person to sign in on the same device can see the last chat.

`handler: async (messages, { signal, sessionId }) => ...` replaces the endpoint. Return a string, a `Response`, or an async generator that yields text.

## Your backend

The widget sends a `POST` with JSON:

```json
{
  "messages": [{ "role": "user", "content": "Do you ship abroad?" }],
  "session_id": "6f1c…",
  "stream": true
}
```

Answer in any of these ways:

| Content type | Body |
|---|---|
| `text/plain` | The reply, streamed or all at once |
| `application/json` | `{ "reply": "..." }`, or OpenAI's format |
| `text/event-stream` | OpenAI-style chunks, or `data: {"delta": "..."}`, ending with `data: [DONE]` |

To show your own error message, answer with an error status and `{ "error": "We're closed today." }`. Keep it under 200 characters.

**Uploads:** each file arrives as a `POST` with a form field called `file`. Visitors can add up to five images, PDFs or text files of 10 MB each. Answer with `{ "url": "https://..." }`. The next message then has `files: [{ url, name, type, size }]`. Remove `files` before you pass messages to an AI service that doesn't know it.

**Another domain:** if your backend isn't on the same domain as your site, it needs CORS headers that allow your site.

## Control it from your page

```js
window.addEventListener("chatbot:ready", () => {
  ChatbotWidget.open();
  ChatbotWidget.send("Where is my order?");
  ChatbotWidget.update({ theme: "dark" });
  ChatbotWidget.on("message", ({ role, text }) => console.log(role, text));
});
```

There is also `close()`, `toggle()`, `off(event, listener)` and `destroy()`. Events: `ready`, `open`, `close`, `message`, `error`.

## Host it yourself

```bash
git clone https://github.com/vishkx/twopin.git
cd twopin
bun install
bun run build
```

Serve `dist/v1.js`, `dist/licences.txt` and the `dist/v1/` folder from the same place, and point the script tag at your `v1.js`. If that's a different domain from your site, send `Access-Control-Allow-Origin: *` with them.

## The older script

Sites using `/sdk/embed-chatbot.js` keep working with the same config and the same backend, and get the new design. The scripts also stay at their first address, `chatbot.vishkx.com`. For new sites use `v1.js`.

## Work on it

See [CONTRIBUTING.md](CONTRIBUTING.md). To report a security problem, see [SECURITY.md](SECURITY.md).

## Licence and credits

Made by [Vishal](https://vishkx.com). [MIT licence](LICENSE): use it, change it and sell what you build with it. Just keep the licence notice with the code. A link back is welcome but not required.

It includes:

- [Preact](https://preactjs.com) and [marked](https://marked.js.org), MIT
- Icons from [Phosphor](https://phosphoricons.com), MIT
- Styles from [Tailwind CSS](https://tailwindcss.com) in the older script's files, MIT
- [Geist](https://vercel.com/font), on the demo site only, SIL Open Font License

Their full texts are in [licences.txt](https://twopin.vishkx.com/licences.txt), and the built files point to it.

OpenAI is a trademark of its owner. This project isn't connected to or endorsed by them.

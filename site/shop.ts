import "@fontsource-variable/geist";
import "@fontsource/big-shoulders-display/latin-800.css";
import "@fontsource/bowlby-one/latin-400.css";
import "@fontsource/italiana/latin-400.css";
import "@fontsource/young-serif/latin-400.css";
import "./shop.css";
import { answer, SITES } from "./sites";

interface Demo {
  open(): void;
  send(text: string): Promise<boolean>;
  update(settings: Record<string, string>): void;
}
const page = window as unknown as { ChatbotConfig: object; ChatbotWidget: Demo };

const asked = new URLSearchParams(location.search).get("site") ?? "";
const id = Object.keys(SITES).includes(asked) ? asked : Object.keys(SITES)[0];
const site = SITES[id];
const put = (selector: string, text: string) => (document.querySelector(selector)!.textContent = text);
document.body.dataset.site = id;
document.title = `${site.name}, a sample site`;
put("b", site.name);
put("h1", site.title);
put("p", site.text);
document.querySelector("nav span")!.append(
  ...site.links.map((text) => Object.assign(document.createElement("i"), { textContent: text, style: "font-style:normal" })),
);

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

page.ChatbotConfig = {
  title: site.name,
  greeting: site.greeting,
  accent: site.accent,
  font: "inherit",
  storage: "none",
  suggestions: site.questions,
  handler: async function* (messages: { content: string }[]) {
    await wait(700);
    for (const word of answer(site, messages[messages.length - 1].content).split(/(?<= )/)) {
      yield word;
      await wait(35);
    }
  },
};

// Plays one conversation, and leaves the chat alone as soon as the visitor uses it
let taken = false;
for (const event of ["pointerdown", "keydown"]) addEventListener(event, () => (taken = true), { capture: true });

addEventListener("chatbot:ready", async () => {
  parent.postMessage("chat-ready", location.origin);
  await wait(700);
  if (taken) return;
  page.ChatbotWidget.open();
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  await wait(1500);
  if (!taken) void page.ChatbotWidget.send(site.questions[0]);
});
addEventListener("message", (event) => {
  if (event.origin !== location.origin || event.source !== parent) return;
  page.ChatbotWidget?.update(event.data);
  // The words make room on the other side
  document.body.dataset.side = event.data.position === "bottom-left" ? "left" : "right";
});

// Added here so that the settings above are there before it starts
document.head.append(Object.assign(document.createElement("script"), { src: "/v1.js" }));

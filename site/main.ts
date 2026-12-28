import "@fontsource-variable/geist";
import "@fontsource-variable/geist-mono";

const SCRIPT = "https://chatbot.vishkx.com/v1.js";
const COLOURS = {
  Forest: "#1f5144",
  Graphite: "#1d1d1f",
  Midnight: "#27408b",
  Plum: "#6d2e5b",
  Copper: "#a5522f",
};

const all = <T extends Element>(selector: string) =>
  Array.from(document.querySelectorAll<T>(selector));
const one = <T extends Element>(selector: string) => document.querySelector<T>(selector)!;

const fields = all<HTMLInputElement | HTMLSelectElement>("[data-k]");
const shop = one<HTMLIFrameElement>("#shop");
let accent = COLOURS.Forest;

/** The settings in the tag, in the order they are shown */
function values(): Record<string, string> {
  const out: Record<string, string> = {};
  for (const field of fields) {
    // The colour is a row of buttons between greeting and theme
    if (field.dataset.k === "theme") out.accent = accent;
    out[field.dataset.k!] = field.value.trim();
  }
  return out;
}

function show() {
  document.documentElement.style.setProperty("--accent", accent);
  shop.contentWindow?.postMessage(values(), location.origin);
}

for (const field of fields) field.addEventListener("input", show);

for (const [name, colour] of Object.entries(COLOURS)) {
  const button = document.createElement("button");
  button.type = "button";
  button.style.setProperty("--c", colour);
  button.setAttribute("aria-label", name);
  button.setAttribute("aria-pressed", String(colour === accent));
  button.addEventListener("click", () => {
    accent = colour;
    all(".sw button").forEach((b) => b.setAttribute("aria-pressed", String(b === button)));
    show();
  });
  one(".sw").append(button);
}

// The sample shop says when its chat can take settings
addEventListener("message", (event) => {
  if (event.source === shop.contentWindow && event.data === "chat-ready") show();
});

const escape = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

function snippet(): string {
  const settings = Object.entries(values())
    .filter(([, value]) => value)
    .map(([key, value]) => `\n  data-${key}="${escape(value)}"`);
  return `<script async src="${SCRIPT}"${settings.join("")}></script>`;
}

let timer = 0;
one("#copy").addEventListener("click", async () => {
  const said = one("#said");
  const before = "Paste it before </body>";
  try {
    await navigator.clipboard.writeText(snippet());
    said.textContent = "Copied. Paste it before </body>";
  } catch {
    said.textContent = "Your browser blocked copying. Try again.";
  }
  clearTimeout(timer);
  timer = window.setTimeout(() => (said.textContent = before), 4000);
});

const tabs = all<HTMLButtonElement>("[role=tab]");
function pick(tab: HTMLButtonElement) {
  for (const other of tabs) {
    const on = other === tab;
    other.setAttribute("aria-selected", String(on));
    other.tabIndex = on ? 0 : -1;
    document.getElementById(other.getAttribute("aria-controls")!)!.hidden = !on;
  }
}
tabs.forEach((tab, i) => {
  tab.addEventListener("click", () => pick(tab));
  tab.addEventListener("keydown", (event) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    const next = tabs[(i + (event.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length];
    pick(next);
    next.focus();
  });
});

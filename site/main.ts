import "@fontsource-variable/geist";
import "@fontsource-variable/geist-mono";
import { COLOURS, SITES, WASHES } from "./sites";

const SCRIPT = "https://twopin.vishkx.com/v1.js";
const all = <T extends Element>(selector: string) =>
  Array.from(document.querySelectorAll<T>(selector));
const one = <T extends Element>(selector: string) => document.querySelector<T>(selector)!;

const fields = all<HTMLInputElement | HTMLSelectElement>("[data-k]");
const shop = one<HTMLIFrameElement>("#shop");
const first = Object.keys(SITES)[0];
let accent = SITES[first].accent;
/** Whether the visitor chose anything under "Change the look" */
let changed = false;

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

for (const field of fields) {
  field.addEventListener("input", () => {
    if (field.dataset.k !== "endpoint") changed = true;
    show();
  });
}

function paint(colour: string) {
  accent = colour;
  document.documentElement.style.setProperty("--wash", WASHES[colour]);
  for (const b of all<HTMLElement>(".sw button")) b.setAttribute("aria-pressed", String(b.dataset.c === colour));
}

for (const [name, colour] of Object.entries(COLOURS)) {
  const button = document.createElement("button");
  button.type = "button";
  button.style.setProperty("--c", colour);
  button.setAttribute("aria-label", name);
  button.dataset.c = colour;
  button.addEventListener("click", () => {
    changed = true;
    paint(colour);
    show();
  });
  one(".sw").append(button);
}

paint(accent);
const start = values();

let swap = 0;
let plug: Animation | undefined;
const still = matchMedia("(prefers-reduced-motion: reduce)");
const picks = Object.entries(SITES).map(([id, site]) => {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = site.label;
  button.setAttribute("aria-pressed", String(id === first));
  const go = () => {
    for (const other of picks) other.button.setAttribute("aria-pressed", String(other.button === button));
    paint(site.accent);
    for (const field of fields) {
      if (field.dataset.k === "title") field.value = site.name;
      if (field.dataset.k === "greeting") field.value = site.greeting;
    }
    document.documentElement.style.setProperty("--accent", accent);
    // Unplugs from one site and into the next
    plug?.cancel();
    if (!still.matches) plug = one(".tag").animate({ translate: ["0", "var(--out)", "var(--out)", "0"], offset: [0, 0.25, 0.6, 1] }, { duration: 900, easing: "ease-in-out" });
    shop.classList.add("away");
    // Once the old site has faded out. Not a new step for the back button.
    clearTimeout(swap);
    swap = window.setTimeout(() => shop.contentWindow!.location.replace(`/shop.html?site=${id}`), 250);
  };
  // The one already there keeps its chat
  button.addEventListener("click", () => {
    if (button.getAttribute("aria-pressed") !== "true") go();
  });
  one(".pick").append(button);
  return { button, go };
});
shop.addEventListener("load", () => shop.classList.remove("away"));

// Starts again without loading the page, which would flash. Opening it in a new tab still works.
one(".home").addEventListener("click", (event) => {
  const { button, ctrlKey, metaKey, shiftKey, altKey } = event as MouseEvent;
  if (button || ctrlKey || metaKey || shiftKey || altKey) return;
  event.preventDefault();
  if (location.hash) history.pushState(null, "", "/");
  scrollTo({ top: 0 });
  changed = false;
  if (JSON.stringify(values()) === JSON.stringify(start)) return;
  for (const field of fields) field.value = start[field.dataset.k!];
  picks[0].go();
});

one("#tune").addEventListener("click", () => {
  const more = one<HTMLElement>("#more");
  more.hidden = !more.hidden;
  one("#tune").setAttribute("aria-expanded", String(!more.hidden));
});

// The sample site says when its chat can take settings
addEventListener("message", (event) => {
  if (event.source === shop.contentWindow && event.data === "chat-ready") show();
});

const escape = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

function snippet(): string {
  // Closed and untouched, the sample site's own title and colours aren't on screen
  const shown = changed || !one<HTMLElement>("#more").hidden;
  const settings = Object.entries(values())
    .filter(([key, value]) => value && (shown || key === "endpoint"))
    .map(([key, value]) => `\n  data-${key}="${escape(value)}"`);
  return `<script async src="${SCRIPT}"${settings.join("")}></script>`;
}

let timer = 0;
one("#copy").addEventListener("click", async () => {
  const said = one("#said");
  one("#copy").classList.remove("done");
  try {
    await navigator.clipboard.writeText(snippet());
    one("#copy").classList.add("done");
    said.textContent = "Copied. Paste it before </body>";
  } catch {
    said.textContent = "Your browser blocked copying. Try again.";
  }
  clearTimeout(timer);
  timer = window.setTimeout(() => {
    one("#copy").classList.remove("done");
    said.textContent = "";
  }, 4000);
});

// Just enough colour to read the examples by
for (const code of all<HTMLElement>("pre code")) {
  code.innerHTML = escape(code.textContent!)
    .replace(/&quot;.*?&quot;/g, "<i>$&</i>")
    .replace(/\b(import|from|const|new|async|await|for|of|in|def|return|if|or|yield)\b(?![^<]*<\/i>)/g, "<b>$1</b>");
}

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

// The star count, from the first star on. Without an answer the button simply has no number.
async function stars() {
  let count = Number(sessionStorage.getItem("stars"));
  if (!count) {
    const answer = await fetch("https://api.github.com/repos/vishkx/twopin");
    if (!answer.ok) return;
    count = (await answer.json()).stargazers_count;
    sessionStorage.setItem("stars", String(count));
  }
  if (!(count > 0)) return;
  one("#stars").textContent = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 }).format(count);
  one("#stars").removeAttribute("hidden");
}
stars().catch(() => {});

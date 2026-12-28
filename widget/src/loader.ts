import { textOn } from "./accent";
import { chatLabel, PANEL_ID, type Core, type CoreModule } from "./contract";
import css from "./loader.css?inline";
import { resolveSettings } from "./settings";
import { addStyles } from "./styles";
import type { EventName } from "./types";
import { BARS, BUBBLE } from "./ui/shapes";

type Listener = (detail?: unknown) => void;

declare global {
  interface Window {
    ChatbotConfig?: Record<string, unknown>;
    ChatbotWidget?: ReturnType<typeof create>;
  }
}

// currentScript is only set while the script first runs
const script =
  (document.currentScript as HTMLScriptElement | null) ??
  document.querySelector<HTMLScriptElement>('script[src*="/v1.js"]');

if (!window.ChatbotWidget) start();
else if (!("open" in window.ChatbotWidget)) {
  console.warn("[chatbot] Not started: the old chat widget is already on this page.");
}

function start() {
  const warn = (problem: string) => console.warn(`[chatbot] ${problem}`);
  const sources = [window.ChatbotConfig, { ...script?.dataset }];
  const settings = resolveSettings(sources, warn);
  if (!settings.endpoint && !settings.handler) {
    console.error(
      '[chatbot] Not started: add data-endpoint="/your/chat/address" to the script tag, or set endpoint in window.ChatbotConfig.',
    );
    return;
  }
  const begin = () => {
    if (window.ChatbotWidget) return;
    window.ChatbotWidget = create(sources, warn);
    // A moment later, so code right after this script can still listen
    setTimeout(() => window.dispatchEvent(new CustomEvent("chatbot:ready")));
  };
  if (document.body) begin();
  else document.addEventListener("DOMContentLoaded", begin, { once: true });
}

function create(sources: (Record<string, unknown> | undefined)[], warn: (p: string) => void) {
  const base = new URL(".", script?.src || location.href).href;
  let settings = resolveSettings(sources, () => {});
  let open = false;
  let core: Core | undefined;
  let loading: Promise<Core | undefined> | undefined;
  let tries = 0;
  let ended = false;
  let turn = 0;
  let shown = false;
  const listeners = new Map<string, Set<Listener>>();

  const host = document.createElement("chat-widget");
  const root = host.attachShadow({ mode: "open" });
  addStyles(root, css);
  const container = document.createElement("div");
  const launcher = drawLauncher();
  container.append(launcher);
  root.append(container);

  const system = matchMedia("(prefers-color-scheme: dark)");
  const applyLook = () => {
    const dark = settings.theme === "dark" || (settings.theme === "auto" && system.matches);
    container.className = `chat${dark ? " dark" : ""}${settings.position === "bottom-left" ? " left" : ""}`;
    const on = settings.accent && textOn(settings.accent, container);
    if (settings.accent && !on) warn(`"accent" isn't a colour: ${settings.accent}`);
    container.style.setProperty("--accent", on ? settings.accent : "");
    container.style.setProperty("--on-accent", on || "");
    launcher.setAttribute("aria-label", chatLabel(settings.title));
  };
  system.addEventListener("change", applyLook);

  // Pages that swap their content would otherwise lose the chat
  let returns = 0;
  let last = 0;
  const watcher = new MutationObserver(() => {
    if (host.isConnected || !document.body) return;
    // Gives up only on a page that keeps removing it straight away
    if (Date.now() - last > 1000) returns = 0;
    last = Date.now();
    if (returns++ < 20) place();
  });
  const place = () => {
    document.body.append(host);
    watcher.disconnect();
    watcher.observe(document.documentElement, { childList: true });
    watcher.observe(document.body, { childList: true });
  };
  place();
  applyLook();

  function emit(event: EventName, detail?: unknown) {
    listeners.get(event)?.forEach((listener) => {
      try {
        listener(detail);
      } catch (error) {
        console.error(error);
      }
    });
  }

  const address = (name: string) =>
    `${base}v1/${name}.js?v=${__VERSION__}${tries ? `&try=${tries}` : ""}`;

  function load(): Promise<Core | undefined> {
    return (loading ??= import(/* @vite-ignore */ address("core"))
      .then((module: CoreModule) => {
        if (ended) return undefined;
        return (core = module.start({
          root,
          container,
          settings,
          close: () => setOpen(false),
          emit,
          loadMarkdown: () =>
            import(/* @vite-ignore */ address("markdown")).catch((error: unknown) => {
              tries++;
              throw error;
            }),
        }));
      })
      .catch((error: unknown) => {
        console.error("[chatbot]", error);
        // Browsers can remember a failed address
        tries++;
        loading = undefined;
        return undefined;
      }));
  }

  async function setOpen(next: boolean, byVisitor = false) {
    root.querySelector(".problem")?.remove();
    if (ended || next === open) return;
    open = next;
    const mine = ++turn;
    if (next && !core) {
      launcher.setAttribute("aria-busy", "true");
      await load();
      launcher.removeAttribute("aria-busy");
      // Closed or removed while loading
      if (mine !== turn || ended) return;
      if (!core) {
        open = false;
        showProblem();
        return;
      }
    }
    const inside = !next && root.activeElement && root.activeElement !== launcher;
    launcher.setAttribute("aria-expanded", String(next));
    core?.setOpen(next, byVisitor);
    if (inside) launcher.focus();
    if (shown === next) return;
    shown = next;
    emit(next ? "open" : "close");
  }

  function showProblem() {
    const problem = document.createElement("div");
    problem.className = "problem";
    problem.setAttribute("role", "alert");
    problem.textContent = "The chat couldn't load. Check your connection and try again.";
    container.append(problem);
  }

  launcher.addEventListener("click", () => void setOpen(!open, true));
  for (const hint of ["pointerenter", "focus"]) {
    launcher.addEventListener(hint, () => void load(), { once: true });
  }

  return {
    open: () => void setOpen(true),
    close: () => void setOpen(false),
    toggle: () => void setOpen(!open),
    /** Opens the chat and sends a message as the visitor */
    async send(text: string): Promise<boolean> {
      await setOpen(true);
      return (await load())?.send(String(text)) ?? false;
    },
    update(changes: Record<string, unknown>) {
      sources.push(changes);
      settings = resolveSettings(sources, () => {});
      resolveSettings([changes], warn);
      applyLook();
      core?.update(settings);
    },
    on(event: EventName, listener: Listener) {
      if (!listeners.has(event)) listeners.set(event, new Set());
      listeners.get(event)!.add(listener);
      // The widget exists, so it is ready
      if (event === "ready") setTimeout(listener);
    },
    off(event: EventName, listener: Listener) {
      listeners.get(event)?.delete(listener);
    },
    destroy() {
      ended = true;
      watcher.disconnect();
      system.removeEventListener("change", applyLook);
      core?.destroy();
      host.remove();
      listeners.clear();
      delete window.ChatbotWidget;
    },
  };
}

/** Built by hand: pages can forbid innerHTML */
function drawLauncher() {
  const svg = (tag: string, attributes: Record<string, string | number>, ...children: Element[]) => {
    const element = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const name in attributes) element.setAttribute(name, String(attributes[name]));
    element.append(...children);
    return element;
  };
  const box = { viewBox: "0 0 24 24", "aria-hidden": "true" };
  const button = document.createElement("button");
  button.type = "button";
  button.className = "launcher";
  button.setAttribute("aria-expanded", "false");
  button.setAttribute("aria-haspopup", "dialog");
  button.setAttribute("aria-controls", PANEL_ID);
  button.append(
    svg(
      "svg",
      { ...box, class: "mark", width: 28, height: 28 },
      svg("path", { d: BUBBLE }),
      ...BARS.map((bar) => svg("rect", bar)),
    ),
    svg("svg", { ...box, class: "down", width: 24, height: 24 }, svg("path", { d: "m6 9 6 6 6-6" })),
  );
  return button;
}

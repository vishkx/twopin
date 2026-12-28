import { textOn } from "./accent";
import { chatLabel, PANEL_ID, type Core, type CoreModule, type OldConfig } from "./contract";
import css from "./loader.css?inline";
import { resolveSettings } from "./settings";
import { addStyles } from "./styles";
import type { EventName } from "./types";
import { OLD_ID } from "./old/config";
import { BARS, BUBBLE } from "./ui/shapes";

type Listener = (detail?: unknown) => void;

declare global {
  interface Window {
    ChatbotConfig?: Record<string, unknown>;
    ChatbotWidget?: Widget;
  }
}

type Source = Record<string, unknown> | undefined;
export type Widget = ReturnType<typeof draw> & { init?: unknown };

export const warn = (problem: string) => console.warn(`[chatbot] ${problem}`);

interface Options {
  /** The folder that holds v1/ */
  base: string;
  /** Later ones win */
  sources: Source[];
  /** Styles for the host element */
  hostCss: string;
  /** Set for embeds of the old widget */
  old?: OldConfig;
  /** Where to draw. Without it the widget makes its own place on the page. */
  place?: { root: ShadowRoot; element: HTMLElement };
}

/** Puts the widget on the page and makes it available to the page's own code */
export function create(options: Options, extra?: { init: unknown }) {
  window.ChatbotWidget = Object.assign(draw(options), extra);
  // A moment later, so code right after this script can still listen
  setTimeout(() => window.dispatchEvent(new CustomEvent("chatbot:ready")));
}

function draw({ base, sources, hostCss, old, place: given }: Options) {
  let settings = resolveSettings(sources, () => {});
  let open = false;
  let core: Core | undefined;
  let loading: Promise<Core | undefined> | undefined;
  let tries = 0;
  let ended = false;
  let turn = 0;
  let shown = false;
  const listeners = new Map<string, Set<Listener>>();

  const host = document.createElement(old ? "div" : "chat-widget");
  // Sites with the old widget may use this to find or hide it
  if (old && !given) host.id = OLD_ID;
  const root = given?.root ?? host.attachShadow({ mode: "open" });
  addStyles(root, hostCss + css);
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
    container.style.fontFamily = settings.font;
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
    // The old widget stayed away once a page removed it, and some pages count on that
    if (old) return;
    watcher.disconnect();
    watcher.observe(document.documentElement, { childList: true });
    watcher.observe(document.body, { childList: true });
  };
  if (given) given.element.append(container);
  else place();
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

  function update(changes: Record<string, unknown>) {
    sources.push(changes);
    settings = resolveSettings(sources, () => {});
    resolveSettings([changes], warn);
    applyLook();
    core?.update(settings);
  }

  function load(): Promise<Core | undefined> {
    return (loading ??= import(/* @vite-ignore */ address(old ? "old" : "core"))
      .then((module: CoreModule) => {
        if (ended) return undefined;
        return (core = module.start({
          root,
          container,
          settings,
          close: () => setOpen(false),
          emit,
          old,
          update,
          loadMarkdown: () =>
            import(/* @vite-ignore */ address(old ? "old-markdown" : "markdown")).catch((error: unknown) => {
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
    update,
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
      container.remove();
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

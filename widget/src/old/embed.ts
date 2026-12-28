import { create, warn } from "../widget";
import { OLD_ID, readOld } from "./config";
import hostCss from "./host.css?inline";
import { init } from "./init";

// currentScript is only set while the script first runs
const script =
  (document.currentScript as HTMLScriptElement | null) ??
  document.querySelector<HTMLScriptElement>('script[src*="embed-chatbot.js"]');
const base = new URL(".", script?.src || location.href).href;

/** The old widget read its config late, so it may be set after this script. Waits up to 5 seconds. */
function start(tries = 50) {
  // A page can add this script again after removing the chat, for example when its content changes
  const ours = document.querySelectorAll(`[id="${OLD_ID}"]`);
  // A page may have an element with this name of its own
  if (Array.from(ours).some((element) => element.shadowRoot)) return;
  const before = window.ChatbotWidget;
  if (before && "open" in before) {
    if (!before.init) return;
    before.destroy();
  }
  const config = window.ChatbotConfig;
  const found = readOld(config);
  if (found) create({ base, sources: [{ ...found.settings }], hostCss, old: found.old }, { init });
  else if (config?.endpoint || config?.handler) create({ base, sources: [config], hostCss }, { init });
  else if (tries) setTimeout(start, 100, tries - 1);
  else warn("Not started: set api.url in window.ChatbotConfig.");
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", () => start(), { once: true });
} else start();

import { create, warn } from "../widget";
import { OLD_ID, readOld } from "./config";
import hostCss from "./host.css?inline";

const script =
  (document.currentScript as HTMLScriptElement | null) ??
  document.querySelector<HTMLScriptElement>('script[src*="chatbot.bundle.js"]');
const base = new URL(".", script?.src || location.href).href;

interface InitConfig extends Record<string, unknown> {
  shadowRoot: ShadowRoot;
  containerId: string;
}

/** How the old loader started the chat: inside a shadow root it had made. Browsers can keep that loader for a year. */
export function init(config: InitConfig) {
  const root = config.shadowRoot;
  const element = root.getElementById(config.containerId);
  if (!element) {
    console.error("Container not found:", config.containerId);
    return;
  }
  const found = readOld(config);
  if (!found) {
    warn("Not started: set api.url in window.ChatbotConfig.");
    return;
  }
  // The old loader puts the old widget's styles in here
  if (root.host.id === OLD_ID) root.querySelectorAll("style").forEach((style) => style.remove());
  create(
    {
      base,
      sources: [{ ...found.settings }],
      hostCss,
      old: found.old,
      place: { root, element },
    },
    { init },
  );
}

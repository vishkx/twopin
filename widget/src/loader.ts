import hostCss from "./host.css?inline";
import { resolveSettings } from "./settings";
import { create, warn } from "./widget";

// currentScript is only set while the script first runs
const script =
  (document.currentScript as HTMLScriptElement | null) ??
  document.querySelector<HTMLScriptElement>('script[src*="/v1.js"]');

if (!window.ChatbotWidget) start();
else if (!("open" in window.ChatbotWidget)) {
  warn("Not started: the old chat widget is already on this page.");
}

function start() {
  const sources = [window.ChatbotConfig, { ...script?.dataset }];
  const settings = resolveSettings(sources, warn);
  if (!settings.endpoint && !settings.handler) {
    console.error(
      '[chatbot] Not started: add data-endpoint="/your/chat/address" to the script tag, or set endpoint in window.ChatbotConfig.',
    );
    return;
  }
  const base = new URL(".", script?.src || location.href).href;
  const begin = () => {
    if (!window.ChatbotWidget) create({ base, sources, hostCss });
  };
  if (document.body) begin();
  else document.addEventListener("DOMContentLoaded", begin, { once: true });
}

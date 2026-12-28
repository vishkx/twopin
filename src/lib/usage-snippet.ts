import type { ConfigType } from "@/types/config";

export const EMBED_SCRIPT_URL = "https://chatbot.vishkx.com/sdk/embed-chatbot.js";

/**
 * The code a site owner pastes into their page. It leaves out the session ID and
 * the addresses built from it: a fixed ID would put every visitor in one chat.
 */
export function buildUsageSnippet(config: Partial<ConfigType>): string {
  const siteConfig: Record<string, unknown> = { ...config };
  if (config.api) {
    siteConfig.api = { url: config.api.url, token: config.api.token };
  }
  // "<" is escaped so that a value can't close the script tag
  const json = JSON.stringify(siteConfig, null, 4)
    .replace(/</g, "\\u003c")
    .split("\n")
    .join("\n  ");

  return `<script>
  window.ChatbotConfig = ${json};
</script>
<script src="${EMBED_SCRIPT_URL}" async></script>`;
}

import type { OldConfig } from "../contract";
import type { Settings } from "../types";

/** The old widget's element on the page */
export const OLD_ID = "chatbot-container";

/** Turns the old widget's config into settings, with the defaults it had. Undefined without an address. */
export function readOld(
  config: Record<string, any> | undefined,
): { settings: Partial<Settings>; old: OldConfig } | undefined {
  const { api = {}, features, theme, position, size, initialMessage } = config ?? {};
  if (!api?.url) return undefined;
  const url = String(api.url);
  // The old widget used this as its "not set"
  const sessionId = api.sessionId === ":sessionId" ? "" : String(api.sessionId || "");
  return {
    settings: {
      endpoint: url,
      title: "Chat with our AI",
      greeting: initialMessage ?? "Hello! I'm the AI assistant. How can I help you today?",
      theme: theme?.mode === "dark" ? "dark" : "light",
      position,
      size,
      voice: !!(features?.voiceInput ?? true),
      uploadUrl: (features?.attachFiles ?? true) ? url : "",
    },
    old: {
      url,
      token: String(api.token || ":token"),
      sessionId,
      toggleTheme: !!(features?.toggleTheme ?? true),
    },
  };
}

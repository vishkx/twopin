import type { FileRef, Settings } from "./types";

export interface Message {
  id: string;
  role: "user" | "assistant";
  text: string;
  files?: FileRef[];
  /** The reply ended before it was finished */
  cut?: true;
}

export interface Saved {
  messages: Message[];
  sessionId: string;
  draft: string;
}

const WEEK = 7 * 24 * 60 * 60 * 1000;
const MOST = 100;

/** Storage can be full, blocked or missing. The chat then simply isn't kept. */
export function openStorage(settings: Settings, now = Date.now) {
  const kind = settings.storage;
  const key = `chatbot:${settings.endpoint}`;
  const area = (): Storage | undefined =>
    kind === "none"
      ? undefined
      : kind === "browser"
        ? localStorage
        : sessionStorage;
  return {
    key,
    clear() {
      try {
        area()?.removeItem(key);
      } catch {
        // Nothing to clear
      }
    },
    load(): Saved | undefined {
      try {
        const saved = JSON.parse(area()?.getItem(key) ?? "null");
        if (!saved) return undefined;
        if (saved.v !== 1 || !Array.isArray(saved.messages) || now() - saved.at > WEEK) {
          area()?.removeItem(key);
          return undefined;
        }
        return saved;
      } catch {
        return undefined;
      }
    },
    save(chat: Saved) {
      try {
        area()?.setItem(
          key,
          JSON.stringify({ ...chat, messages: chat.messages.slice(-MOST), v: 1, at: now() }),
        );
      } catch {
        // Not kept
      }
    },
  };
}

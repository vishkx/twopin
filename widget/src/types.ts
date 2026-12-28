export interface FileRef {
  url: string;
  name: string;
  type: string;
  size: number;
}

/** One message as the site's API sees it */
export interface ApiMessage {
  role: "user" | "assistant";
  content: string;
  files?: FileRef[];
}

export type Handler = (
  messages: ApiMessage[],
  options: { signal: AbortSignal; sessionId: string },
) => HandlerResult | Promise<HandlerResult>;
export type HandlerResult = string | Response | AsyncIterable<string>;

export type Headers = Record<string, string>;

export interface Settings {
  endpoint: string;
  title: string;
  greeting: string;
  suggestions: string[];
  /** Empty means the neutral default */
  accent: string;
  /** Empty means the device's own */
  font: string;
  theme: "auto" | "light" | "dark";
  position: "bottom-right" | "bottom-left";
  size: "sm" | "md" | "lg" | "xl" | "full";
  uploadUrl: string;
  voice: boolean;
  headers?: Headers | (() => Headers | Promise<Headers>);
  handler?: Handler;
  storage: "tab" | "browser" | "none";
}

export type EventName = "ready" | "open" | "close" | "message" | "error";

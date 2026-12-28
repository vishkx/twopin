import type { Settings } from "./types";

const DEFAULTS: Settings = {
  endpoint: "",
  title: "Chat",
  greeting: "Hi. How can I help?",
  suggestions: [],
  accent: "",
  font: "",
  theme: "auto",
  position: "bottom-right",
  size: "md",
  uploadUrl: "",
  voice: true,
  storage: "tab",
};

const CHOICES: Partial<Record<keyof Settings, string[]>> = {
  theme: ["auto", "light", "dark"],
  position: ["bottom-right", "bottom-left"],
  size: ["sm", "md", "lg", "xl", "full"],
  storage: ["tab", "browser", "none"],
};

/**
 * Turns what the site owner wrote into full settings. Later sources win.
 * A wrong value is reported and left at its default, so a typo never breaks the chat.
 */
export function resolveSettings(
  sources: (Record<string, unknown> | undefined)[],
  warn: (problem: string) => void,
): Settings {
  const out: Record<string, unknown> = { ...DEFAULTS };
  for (const source of sources) {
    for (const key of Object.keys(DEFAULTS).concat("headers", "handler") as (keyof Settings)[]) {
      const value = source?.[key];
      if (value === undefined || value === null) continue;
      const fixed = check(key, value);
      if (fixed === undefined) warn(`"${key}" has a value that can't be used: ${String(value)}`);
      else out[key] = fixed;
    }
  }
  return out as unknown as Settings;
}

function check(key: keyof Settings, value: unknown): unknown {
  if (CHOICES[key]) return CHOICES[key].includes(value as string) ? value : undefined;
  switch (key) {
    case "voice":
      // An attribute arrives as text
      return value === true || value === "true" || value === ""
        ? true
        : value === false || value === "false"
          ? false
          : undefined;
    case "suggestions": {
      const list = typeof value === "string" ? value.split("|") : value;
      if (!Array.isArray(list)) return undefined;
      return list.map((s) => String(s).trim()).filter(Boolean).slice(0, 4);
    }
    case "headers":
      return typeof value === "function" || typeof value === "object" ? value : undefined;
    case "handler":
      return typeof value === "function" ? value : undefined;
    default:
      return typeof value === "string" ? value.trim() : undefined;
  }
}

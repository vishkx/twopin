import type { RenderMarkdown, H, Parts } from "./markdown";
import type { EventName, Settings } from "./types";

/**
 * What v1.js gives the core and gets back. Browsers can run a v1.js that is a few
 * minutes older than the core, so only ever add to these. Never rename or remove.
 */
export interface Host {
  root: ShadowRoot;
  /** Themed element that everything is drawn in */
  container: HTMLElement;
  settings: Settings;
  /** Closes the panel and gives focus back to the launcher if it was inside */
  close(): void;
  emit(event: EventName, detail?: unknown): void;
  loadMarkdown(): Promise<{ createRenderer(h: H, parts: Parts): RenderMarkdown }>;
  /** Only for embeds of the old widget */
  old?: OldConfig;
  update?(changes: Record<string, unknown>): void;
}

/** What only the old widget's config had */
export interface OldConfig {
  url: string;
  token: string;
  /** Empty when the page didn't choose one */
  sessionId: string;
  toggleTheme: boolean;
}

export interface Core {
  setOpen(open: boolean, focus: boolean): void;
  send(text: string): boolean;
  update(settings: Settings): void;
  destroy(): void;
}

export interface CoreModule {
  start(host: Host): Core;
}

export const PANEL_ID = "panel";
export const chatLabel = (title: string) => (/\bchat\b/i.test(title) ? title : `${title} chat`);

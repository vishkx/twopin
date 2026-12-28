import { ask, ChatError } from "./api";
import { openStorage, type Message } from "./storage";
import type { ApiMessage, FileRef, Settings } from "./types";

export type { Message };

export interface Notice {
  /** "stopped" is neutral, "error" is not */
  kind: "stopped" | "error";
  text: string;
  /** Whether "Try again" makes sense */
  retry: boolean;
}

export interface ChatState {
  messages: Message[];
  /** "waiting": nothing has arrived yet. "replying": text is coming in. */
  status: "idle" | "waiting" | "replying";
  notice?: Notice;
  draft: string;
  /** Goes up with each new chat */
  round: number;
}

type Emit = (event: "message" | "error", detail: unknown) => void;

/** How often a growing reply is shown and saved */
const SHOW_MS = 32;
const SAVE_MS = 1000;

/** One conversation, without any UI. */
export class Chat {
  state: ChatState;
  private sessionId: string;
  private store: ReturnType<typeof openStorage>;
  private keptIn: string;
  private listeners = new Set<() => void>();
  private control?: AbortController;
  private timer?: ReturnType<typeof setTimeout>;
  private savedAt = 0;

  constructor(
    private settings: () => Settings,
    private emit: Emit,
  ) {
    this.store = openStorage(settings());
    this.keptIn = settings().storage + settings().endpoint;
    const saved = this.store.load();
    this.sessionId = saved?.sessionId ?? newId();
    const messages = saved?.messages ?? [];
    this.state = { messages, status: "idle", draft: saved?.draft ?? "", round: 0 };
    this.state.notice = interrupted(messages);
  }

  subscribe(listener: () => void) {
    this.listeners.add(listener);
    return () => void this.listeners.delete(listener);
  }

  setDraft(draft: string) {
    this.set({ draft });
  }

  /** Another tab changed the same chat */
  adopt(key: string | null) {
    if (key !== this.store.key || this.state.status !== "idle") return;
    const saved = this.store.load();
    if (!saved) return;
    const same = (list: Message[]) => list.map((m) => m.id + m.text.length).join();
    if (same(saved.messages) === same(this.state.messages)) return;
    this.sessionId = saved.sessionId;
    this.state = {
      ...this.state,
      messages: saved.messages,
      notice: undefined,
      round: this.state.round + (saved.messages.length ? 0 : 1),
    };
    this.listeners.forEach((listener) => listener());
  }

  /** Call after the settings change */
  refresh() {
    const { storage, endpoint } = this.settings();
    if (this.keptIn === storage + endpoint) return;
    this.keptIn = storage + endpoint;
    this.store.clear();
    this.store = openStorage(this.settings());
    this.set({});
  }

  /** Returns false when a reply is still being written or there is nothing to send */
  send(text: string, files: FileRef[] = []): boolean {
    text = text.trim();
    if (this.state.status !== "idle" || (!text && !files.length)) return false;
    const message: Message = { id: newId(), role: "user", text };
    if (files.length) message.files = files;
    this.set({ messages: [...this.state.messages, message] });
    this.emit("message", { role: "user", text });
    void this.run();
    return true;
  }

  stop() {
    this.control?.abort();
  }

  /** Asks again for the reply to the last question. The old reply stays until the new one starts. */
  retry() {
    if (this.state.status === "idle" && this.state.messages.some((m) => m.role === "user")) {
      void this.run();
    }
  }

  reset() {
    this.cancel();
    this.sessionId = newId();
    this.set({
      messages: [],
      status: "idle",
      notice: undefined,
      draft: "",
      round: this.state.round + 1,
    });
  }

  /** The page is going away. Otherwise the browser ends the request and it looks like a network failure. */
  leave() {
    if (this.state.status === "idle") return;
    this.cancel();
    this.set({ status: "idle", notice: interrupted(this.state.messages) });
  }

  /** Ends any reply without touching what is saved */
  cancel() {
    const control = this.control;
    this.control = undefined;
    control?.abort();
  }

  private async run() {
    const control = (this.control = new AbortController());
    // After "New chat" this run no longer owns the conversation
    const current = () => this.control === control;
    const before = this.state.messages;
    const question = before.map((m) => m.role).lastIndexOf("user");
    const asked = before.slice(0, question + 1);
    const reply: Message = { id: newId(), role: "assistant", text: "", cut: true };
    this.set({ status: "waiting", notice: undefined });

    let notice: Notice | undefined;
    try {
      for await (const part of ask(
        this.settings(),
        asked.map(toApi),
        this.sessionId,
        control.signal,
      )) {
        if (!current()) return;
        reply.text += part;
        const messages = [...asked, { ...reply }];
        if (this.state.status === "waiting") this.set({ status: "replying", messages });
        else this.setSoon({ messages });
      }
    } catch (error) {
      if (!current()) return;
      if (control.signal.aborted) {
        if (!reply.text) notice = { kind: "stopped", text: "You stopped the reply.", retry: true };
      } else {
        const known = error instanceof ChatError ? error : new ChatError("Something went wrong.");
        notice = { kind: "error", text: known.message, retry: true };
        const last = asked[asked.length - 1];
        // Never reached the server: hand the text back, unless something new was typed or files would be lost
        if (
          !known.delivered &&
          before.length === asked.length &&
          !this.state.draft.trim() &&
          !last.files
        ) {
          notice = {
            kind: "error",
            text: `${known.message} Your message is back in the box.`,
            retry: false,
          };
          this.set({ messages: asked.slice(0, -1), draft: last.text });
        }
      }
    }
    if (!current()) return;
    // Stopped on purpose counts as finished
    if (notice?.kind !== "error") delete reply.cut;
    this.control = undefined;
    this.set({
      status: "idle",
      notice,
      ...(reply.text && { messages: [...asked, reply] }),
    });
    if (reply.text) this.emit("message", { role: "assistant", text: reply.text });
    if (notice?.kind === "error") this.emit("error", { message: notice.text });
  }

  private set(change: Partial<ChatState>, save = true) {
    clearTimeout(this.timer);
    this.timer = undefined;
    this.state = { ...this.state, ...change };
    if (save || Date.now() - this.savedAt > SAVE_MS) {
      this.savedAt = Date.now();
      const { messages, draft } = this.state;
      this.store.save({ messages, sessionId: this.sessionId, draft });
    }
    this.listeners.forEach((listener) => listener());
  }

  private setSoon(change: Partial<ChatState>) {
    this.state = { ...this.state, ...change };
    this.timer ??= setTimeout(() => this.set({}, false), SHOW_MS);
  }
}

function interrupted(messages: Message[]): Notice | undefined {
  const last = messages[messages.length - 1];
  return last?.role === "user" || last?.cut
    ? { kind: "stopped", text: "The reply was interrupted.", retry: true }
    : undefined;
}

function toApi({ role, text, files }: Message): ApiMessage {
  return files ? { role, content: text, files } : { role, content: text };
}

export function newId(): string {
  // randomUUID is missing on pages without https
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

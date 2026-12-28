import { beforeEach, expect, spyOn, test } from "bun:test";
import { Chat } from "../src/chat";
import { resolveSettings } from "../src/settings";
import type { ApiMessage, Settings } from "../src/types";

spyOn(console, "error").mockImplementation(() => {});

class FakeStorage {
  data = new Map<string, string>();
  getItem = (k: string) => this.data.get(k) ?? null;
  setItem = (k: string, v: string) => void this.data.set(k, v);
  removeItem = (k: string) => void this.data.delete(k);
}
beforeEach(() => {
  Object.assign(globalThis, { sessionStorage: new FakeStorage(), localStorage: new FakeStorage() });
});

/** A reply the test writes by hand */
function script() {
  const asked: ApiMessage[][] = [];
  let push: (v: string | Error | null) => void = () => {};
  const handler = async function* (messages: ApiMessage[]) {
    asked.push(messages);
    const queue: (string | Error | null)[] = [];
    let wake = () => {};
    push = (v) => {
      queue.push(v);
      wake();
    };
    for (;;) {
      while (!queue.length) await new Promise<void>((r) => (wake = r));
      const v = queue.shift()!;
      if (v === null) return;
      if (v instanceof Error) throw v;
      yield v;
    }
  };
  return { handler, asked, push: (v: string | Error | null) => push(v) };
}
const events: [string, any][] = [];
const make = (extra: Partial<Settings>) => {
  events.length = 0;
  const settings = resolveSettings([{ endpoint: "/chat", ...extra }], () => {});
  return new Chat(() => settings, (name, detail) => events.push([name, detail]));
};
const tick = (ms = 50) => new Promise((r) => setTimeout(r, ms));
const texts = (chat: Chat) => chat.state.messages.map((m) => m.text);

test("a full exchange", async () => {
  const s = script();
  const chat = make({ handler: s.handler });
  expect(chat.send("  hi ")).toBe(true);
  expect(chat.send("again")).toBe(false);
  expect(chat.state.status).toBe("waiting");
  await tick();
  s.push("Hel");
  await tick();
  expect(chat.state.status).toBe("replying");
  s.push("lo");
  s.push(null);
  await tick();
  expect(texts(chat)).toEqual(["hi", "Hello"]);
  expect(chat.state.status).toBe("idle");
  expect(events).toEqual([
    ["message", { role: "user", text: "hi" }],
    ["message", { role: "assistant", text: "Hello" }],
  ]);
});

test("stop keeps the text so far", async () => {
  const s = script();
  const chat = make({ handler: s.handler });
  chat.send("hi");
  await tick();
  s.push("Half");
  await tick();
  chat.stop();
  await tick();
  expect(texts(chat)).toEqual(["hi", "Half"]);
  expect(chat.state).toMatchObject({ status: "idle", notice: undefined });
});

test("a reply that breaks half-way keeps its text and can be tried again", async () => {
  const s = script();
  const chat = make({ handler: s.handler });
  chat.send("hi");
  await tick();
  s.push("Half");
  s.push(new Error("boom"));
  await tick();
  expect(texts(chat)).toEqual(["hi", "Half"]);
  expect(chat.state.notice).toMatchObject({ kind: "error", retry: true });
  chat.retry();
  await tick();
  expect(texts(chat)).toEqual(["hi", "Half"]);
  expect(s.asked[1]).toEqual([{ role: "user", content: "hi" }]);
  s.push("Whole");
  s.push(null);
  await tick();
  expect(texts(chat)).toEqual(["hi", "Whole"]);
});

test("an old reply never lands in a new chat", async () => {
  const s = script();
  const chat = make({ handler: s.handler });
  chat.send("hi");
  await tick();
  s.push("Half");
  await tick();
  chat.reset();
  s.push("late");
  await tick();
  expect(chat.state).toMatchObject({ messages: [], status: "idle", notice: undefined });
});

const offline = (async () => {
  throw new TypeError("Failed to fetch");
}) as unknown as typeof fetch;

test("a message that never left goes back in the box", async () => {
  globalThis.fetch = offline;
  const chat = make({});
  chat.send("hi");
  await tick(400);
  expect(chat.state).toMatchObject({ messages: [], draft: "hi", notice: { retry: false } });
});

test("text typed in the meantime is not overwritten", async () => {
  globalThis.fetch = offline;
  const chat = make({});
  chat.send("hi");
  chat.setDraft("new");
  await tick(400);
  expect(texts(chat)).toEqual(["hi"]);
  expect(chat.state).toMatchObject({ draft: "new", notice: { retry: true } });
});

test("a reload keeps the chat, the draft and an interrupted question", async () => {
  const s = script();
  const first = make({ handler: s.handler });
  first.send("hi");
  await tick();
  first.setDraft("next");
  first.leave();
  expect(first.state).toMatchObject({ status: "idle", notice: { retry: true } });
  const second = make({ handler: s.handler });
  expect(texts(second)).toEqual(["hi"]);
  expect(second.state).toMatchObject({ draft: "next", notice: { retry: true } });
});

test("a browser chat ends after 7 days, and blocked storage is fine", () => {
  const old = { v: 1, at: Date.now() - 8 * 864e5, sessionId: "x", draft: "old", messages: [] };
  localStorage.setItem("chatbot:/chat", JSON.stringify(old));
  expect(make({ storage: "browser" }).state.draft).toBe("");
  Object.defineProperty(globalThis, "sessionStorage", {
    configurable: true,
    get() {
      throw new Error("blocked");
    },
  });
  const chat = make({});
  chat.setDraft("ok");
  expect(chat.state.draft).toBe("ok");
  Object.defineProperty(globalThis, "sessionStorage", { configurable: true, writable: true, value: undefined });
});

test("a reply cut off by leaving says so after a reload", async () => {
  const s = script();
  const first = make({ handler: s.handler });
  first.send("hi");
  await tick();
  s.push("Half");
  await tick();
  first.leave();
  const second = make({ handler: s.handler });
  expect(texts(second)).toEqual(["hi", "Half"]);
  expect(second.state.notice).toMatchObject({ kind: "stopped", retry: true });
});

test("a message sent by the page leaves the visitor's draft alone", async () => {
  const chat = make({ handler: () => "ok" });
  chat.setDraft("half a thought");
  chat.send("Track my order");
  await tick();
  expect(chat.state.draft).toBe("half a thought");
});

test("a token that can't be fetched counts as not sent", async () => {
  const headers = async () => {
    throw new TypeError("Failed to fetch");
  };
  const chat = make({ headers });
  chat.send("hi");
  await tick(400);
  expect(chat.state).toMatchObject({ messages: [], draft: "hi" });
});

test("tabs sharing a chat follow each other", async () => {
  const shared = { storage: "browser" as const, handler: () => "ok" };
  const a = make(shared);
  const b = make(shared);
  a.send("from a");
  await tick();
  b.setDraft("mine");
  b.adopt("chatbot:/chat");
  // b saved its own, older view when it typed, so a's exchange has to survive that
  a.setDraft("x");
  b.adopt("chatbot:/chat");
  expect(texts(b)).toEqual(["from a", "ok"]);
  expect(b.state.draft).toBe("mine");
  b.reset();
  a.adopt("chatbot:/chat");
  expect(texts(a)).toEqual([]);
});

test("switching storage off removes what was kept", () => {
  const settings = resolveSettings([{ endpoint: "/chat" }], () => {});
  const chat = new Chat(() => settings, () => {});
  chat.setDraft("x");
  expect(sessionStorage.getItem("chatbot:/chat")).toContain("x");
  settings.storage = "none";
  chat.refresh();
  expect(sessionStorage.getItem("chatbot:/chat")).toBeNull();
});

test("a damaged saved chat is dropped instead of shown", () => {
  const good = { id: "a", role: "user", text: "hi" };
  for (const messages of [[null], [{ id: "a", role: "user" }], [{ ...good, files: [null] }], [{ ...good, files: 1 }]]) {
    sessionStorage.setItem("chatbot:/chat", JSON.stringify({ messages, sessionId: "s", draft: "", v: 1, at: Date.now() }));
    expect(texts(make({}))).toEqual([]);
  }
  const files = [{ url: "https://a.b/c", name: "c", type: "", size: 1 }];
  sessionStorage.setItem("chatbot:/chat", JSON.stringify({ messages: [{ ...good, files }], sessionId: "s", draft: "", v: 1, at: Date.now() }));
  expect(texts(make({}))).toEqual(["hi"]);
});

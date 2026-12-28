import { beforeEach, expect, spyOn, test } from "bun:test";
import { Chat, type Old } from "../src/chat";
import { readOld } from "../src/old/config";
import { resolveSettings } from "../src/settings";

spyOn(console, "error").mockImplementation(() => {});
const tick = (ms = 30) => new Promise((r) => setTimeout(r, ms));

beforeEach(() => {
  const data = new Map<string, string>();
  Object.assign(globalThis, {
    sessionStorage: {
      getItem: (k: string) => data.get(k) ?? null,
      setItem: (k: string, v: string) => void data.set(k, v),
      removeItem: (k: string) => void data.delete(k),
    },
  });
});

test("old config with its old defaults", () => {
  expect(readOld(undefined)).toBeUndefined();
  expect(readOld({ api: {} })).toBeUndefined();
  const { settings, old } = readOld({ api: { url: "/a", sessionId: ":sessionId" } })!;
  expect(old).toEqual({ url: "/a", token: ":token", sessionId: "", toggleTheme: true });
  expect(resolveSettings([settings], () => {})).toMatchObject({
    endpoint: "/a",
    uploadUrl: "/a",
    theme: "light",
    position: "bottom-right",
    size: "md",
    voice: true,
    greeting: "Hello! I'm the AI assistant. How can I help you today?",
  });
});

test("old config, everything set", () => {
  const { settings, old } = readOld({
    api: { url: "/a", token: "t", sessionId: 42 },
    theme: { mode: "dark" },
    position: "bottom-left",
    size: "xl",
    initialMessage: "Hey",
    features: { toggleTheme: false, voiceInput: false, attachFiles: false },
  })!;
  expect(old).toEqual({ url: "/a", token: "t", sessionId: "42", toggleTheme: false });
  expect(settings).toMatchObject({
    theme: "dark",
    position: "bottom-left",
    size: "xl",
    greeting: "Hey",
    voice: false,
    uploadUrl: "",
  });
});

function setup(change: Partial<Old> = {}) {
  let made = 0;
  const asked: [string, string][] = [];
  const old: Old = {
    sessionId: "",
    newId: () => `s${++made}`,
    async *reply({ content }, session) {
      asked.push([session, content]);
      yield "a";
      yield "b";
    },
    history: async () => [],
    upload: async () => ({ url: "", name: "", type: "", size: 0 }),
    fileTypes: "",
    toggleTheme: false,
    ...change,
  };
  const settings = resolveSettings([{ endpoint: "/a" }], () => {});
  const start = (more: Partial<Old> = {}) => new Chat(() => settings, () => {}, { ...old, ...more });
  return { start, asked };
}
const texts = (chat: Chat) => chat.state.messages.map((m) => m.text);

test("the page's session wins over the one kept by the tab", async () => {
  const { start, asked } = setup();
  start().send("one");
  await tick();
  expect(asked).toEqual([["s1", "one"]]);
  const mine = start({ sessionId: "mine" });
  expect(texts(mine)).toEqual([]);
  mine.send("two");
  await tick();
  expect(asked[1]).toEqual(["mine", "two"]);
});

test("server history replaces the browser's copy, even when it is empty", async () => {
  const { start } = setup();
  start().send("one");
  await tick();
  const failing = start({ history: () => Promise.reject(new Error("down")) });
  await tick();
  expect(texts(failing)).toEqual(["one", "a", "b"]);
  const loaded = start({ history: async () => [{ id: "x", role: "user", text: "theirs" }] });
  await tick();
  expect(texts(loaded)).toEqual(["theirs"]);
  expect(loaded.state.notice?.retry).toBe(false);
  const empty = start();
  await tick();
  expect(texts(empty)).toEqual([]);
});

test("New chat while history loads isn't filled with the old chat", async () => {
  const { start, asked } = setup({
    sessionId: "mine",
    history: async (session) => {
      await tick(20);
      return [{ id: "x", role: "user", text: session }];
    },
  });
  const chat = start();
  chat.reset();
  chat.send("hi");
  await tick(80);
  expect(texts(chat)).toEqual(["hi", "a", "b"]);
  expect(asked).toEqual([["s1", "hi"]]);
});

test("a stop while history loads never sends the question", async () => {
  const { start, asked } = setup({ sessionId: "mine", history: () => tick(60).then(() => []) });
  const chat = start();
  chat.send("hi");
  await tick(10);
  chat.stop();
  await tick(100);
  expect(asked).toEqual([]);
  expect(chat.state.status).toBe("idle");
  expect(texts(chat)).toEqual(["hi"]);
});

test("stop and send again while history loads keeps the history", async () => {
  const history = () => tick(60).then(() => [{ id: "x", role: "user" as const, text: "past" }]);
  const { start, asked } = setup({ sessionId: "mine", history });
  const chat = start();
  chat.send("hi");
  chat.stop();
  await tick(10);
  chat.send("again");
  await tick(120);
  expect(texts(chat)).toEqual(["past", "hi", "again", "a", "b"]);
  expect(asked).toEqual([["mine", "again"]]);
});

test("history that arrives after the chat was removed changes nothing", async () => {
  const { start } = setup({
    sessionId: "mine",
    history: async () => {
      await tick(20);
      return [{ id: "x", role: "user", text: "late" }];
    },
  });
  const before = start();
  before.cancel();
  const next = start({ history: () => Promise.reject(new Error("down")) });
  next.send("new");
  await tick(80);
  expect(texts(before)).toEqual([]);
  expect(texts(start({ history: () => Promise.reject(new Error("down")) }))).toEqual(["new", "a", "b"]);
});

import { afterEach, expect, spyOn, test } from "bun:test";
import { ask, ChatError, readReply } from "../src/api";
import { resolveSettings } from "../src/settings";
import type { Settings } from "../src/types";

const enc = new TextEncoder();
const log = spyOn(console, "error").mockImplementation(() => {});
const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
  log.mockClear();
});

function reply(body: string, type: string, status = 200, size = Infinity) {
  const bytes = enc.encode(body);
  const stream = new ReadableStream<Uint8Array>({
    start(c) {
      if (size === Infinity) c.enqueue(bytes);
      else for (let i = 0; i < bytes.length; i += size) c.enqueue(bytes.slice(i, i + size));
      c.close();
    },
  });
  return new Response(stream, { status, headers: { "content-type": type } });
}
async function text(parts: AsyncIterable<string>) {
  let all = "";
  for await (const part of parts) all += part;
  return all;
}
const failure = (work: Promise<unknown>) => work.then(() => null, (e) => e as ChatError);
const SSE = "text/event-stream; charset=utf-8";

test.each([
  ["short JSON", '{"reply":"Hé 👋"}', "application/json"],
  ["OpenAI JSON", '{"choices":[{"message":{"content":"Hé 👋"}}]}', "application/json"],
  ["plain text", "Hé 👋", "text/plain"],
  ["short events", 'data: {"delta":"Hé "}\n\ndata: {"delta":"👋"}\n\n', SSE],
  ["no space, \\r\\n", 'data:{"delta":"Hé "}\r\n\r\ndata:{"delta":"👋"}\r\n\r\n', SSE],
  ["no last blank line", 'data: {"delta":"Hé "}\n\ndata: {"delta":"👋"}', SSE],
  [
    "OpenAI events",
    ': hi\n\ndata: {"choices":[{"delta":{"role":"assistant"}}]}\n\ndata: {"choices":[{"delta":{"content":"Hé 👋"}}]}\n\ndata: {"choices":[],"usage":{}}\n\ndata: [DONE]\n\ndata: {"delta":"no"}\n\n',
    SSE,
  ],
])("%s reads the same however it is split", async (_, body, type) => {
  for (let size = 1; size <= 12; size++) {
    expect(await text(readReply(reply(body, type, 200, size)))).toBe("Hé 👋");
  }
});

test("a short error text is shown, technical details are not", async () => {
  const shown = await failure(text(readReply(reply('{"error":"Closed today"}', "application/json", 503))));
  expect(shown?.message).toBe("Closed today");
  const secret = '{"error":{"message":"Incorrect API key sk-123"}}';
  for (const r of [
    reply(secret, "application/json", 401),
    reply(secret, "application/json"),
    reply(`data: ${secret}\n\n`, SSE),
    reply("<h1>502 nginx</h1>", "text/html", 502),
    reply("<!doctype html><h1>Home</h1>", "text/html"),
  ]) {
    expect((await failure(text(readReply(r))))?.message).toBe(
      "Something went wrong and the reply didn't arrive.",
    );
  }
  expect((await failure(text(readReply(reply("", "text/plain", 429)))))?.message).toStartWith("Too many");
});

const make = (extra: Partial<Settings>) =>
  resolveSettings([{ endpoint: "/chat", ...extra }], () => {});
const hello = [{ role: "user" as const, content: "hi" }];
const never = new AbortController().signal;

test("the request matches the documented shape", async () => {
  let seen: [string, RequestInit] | undefined;
  globalThis.fetch = (async (url: string, init: RequestInit) => {
    seen = [url, init];
    return reply('{"reply":"ok"}', "application/json");
  }) as unknown as typeof fetch;
  const headers = async () => ({ Authorization: "Bearer short" });
  expect(await text(ask(make({ headers }), hello, "s1", never))).toBe("ok");
  expect(seen![0]).toBe("/chat");
  expect(JSON.parse(seen![1].body as string)).toEqual({ messages: hello, session_id: "s1", stream: true });
  const sent = () => Object.fromEntries(seen![1].headers as Headers);
  expect(sent()).toEqual({ authorization: "Bearer short", "content-type": "application/json" });
  await text(ask(make({ headers: () => new Headers({ "X-A": "1" }) }), hello, "s1", never));
  expect(sent()).toMatchObject({ "x-a": "1" });
});

test("a network failure says it never arrived", async () => {
  globalThis.fetch = (async () => {
    throw new TypeError("Failed to fetch");
  }) as unknown as typeof fetch;
  const error = await failure(text(ask(make({}), hello, "s", never)));
  expect(error?.delivered).toBe(false);
});

test("a handler can return text, parts or a Response", async () => {
  async function* parts() {
    yield "a";
    yield "b";
  }
  for (const handler of [() => "ab", parts, async () => reply("ab", "text/plain")]) {
    expect(await text(ask(make({ handler }), hello, "s", never))).toBe("ab");
  }
});

test("stop works even if a handler ignores the signal", async () => {
  const control = new AbortController();
  async function* stuck() {
    yield "a";
    await new Promise(() => {});
  }
  setTimeout(() => control.abort(), 20);
  const error = await failure(text(ask(make({ handler: stuck }), hello, "s", control.signal)));
  expect(error?.name).toBe("AbortError");
});

test("empty and very late replies are errors", async () => {
  expect((await failure(text(ask(make({ handler: () => "" }), hello, "s", never))))?.message).toBe(
    "The reply was empty.",
  );
  const handler = () => new Promise<string>(() => {});
  expect((await failure(text(ask(make({ handler }), hello, "s", never, 20))))?.message).toBe(
    "The reply is taking too long.",
  );
});

test("an event that arrives damaged or cut off is an error, other notes are skipped", async () => {
  const got: string[] = [];
  const read = async (body: string) => {
    got.length = 0;
    for await (const part of readReply(reply(body, SSE))) if (part) got.push(part);
  };
  await read('data: ping\n\ndata: {"delta":"a"}\n\n');
  expect(got).toEqual(["a"]);
  expect(await failure(read('data: {"delta":"a"}\n\ndata: {"delta":"b'))).toBeInstanceOf(Error);
  expect(got).toEqual(["a"]);
});

test("stop closes a Response from a handler", async () => {
  let closed = false;
  const stream = new ReadableStream<Uint8Array>({
    start: (c) => c.enqueue(enc.encode("a")),
    cancel: () => void (closed = true),
  });
  const settings = resolveSettings([{ endpoint: "/chat", handler: async () => new Response(stream) }], () => {});
  const control = new AbortController();
  const work = (async () => {
    for await (const part of ask(settings, [], "s", control.signal)) if (part) setTimeout(() => control.abort(), 10);
  })();
  expect((await failure(work))?.name).toBe("AbortError");
  await new Promise((r) => setTimeout(r, 20));
  expect(closed).toBe(true);
});

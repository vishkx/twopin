import type { ApiMessage, Settings } from "./types";

/** An error whose message is written for the visitor */
export class ChatError extends Error {
  /** False when the message can't have reached the server */
  constructor(
    message: string,
    readonly delivered = true,
  ) {
    super(message);
  }
}

export const GENERIC = "Something went wrong and the reply didn't arrive.";
const FIRST_ANSWER_MS = 60_000;

/** Sends the chat and yields the reply's text as it arrives. Throws ChatError, or AbortError after a stop. */
export async function* ask(
  settings: Settings,
  messages: ApiMessage[],
  sessionId: string,
  stop: AbortSignal,
  firstAnswerMs = FIRST_ANSWER_MS,
): AsyncGenerator<string> {
  const control = new AbortController();
  const onStop = () => control.abort();
  if (stop.aborted) control.abort();
  stop.addEventListener("abort", onStop);
  let late = false;
  const timer = setTimeout(() => {
    late = true;
    control.abort();
  }, firstAnswerMs);

  try {
    const result = await orAbort(
      settings.handler
        ? Promise.resolve(settings.handler(messages, { signal: control.signal, sessionId }))
        : post(settings, messages, sessionId, control.signal),
      control.signal,
    );
    const parts =
      typeof result === "string"
        ? [result]
        : result instanceof Response
          ? readReply(result, control.signal)
          : result;
    let some = false;
    for await (const part of untilAbort(parts, control.signal)) {
      if (!part) continue;
      some = true;
      clearTimeout(timer);
      yield part;
    }
    if (!some) throw new ChatError("The reply was empty.");
  } catch (error) {
    if (stop.aborted) throw abortError();
    if (late) throw new ChatError("The reply is taking too long.");
    if (error instanceof ChatError) throw error;
    console.error("[chatbot]", error);
    throw new ChatError(GENERIC);
  } finally {
    clearTimeout(timer);
    stop.removeEventListener("abort", onStop);
    // Also ends a connection the reader left open, for example after [DONE]
    control.abort();
  }
}

async function post(
  settings: Settings,
  messages: ApiMessage[],
  sessionId: string,
  signal: AbortSignal,
): Promise<Response> {
  return reach(async () => {
    const headers = await readHeaders(settings);
    if (!headers.has("Content-Type")) headers.set("Content-Type", "application/json");
    return fetch(settings.endpoint, {
      method: "POST",
      headers,
      body: JSON.stringify({ messages, session_id: sessionId, stream: true }),
      signal,
    });
  }, signal);
}

/** Runs a request. If it can't get through, throws an error that says the message never arrived. */
export async function reach(
  request: () => Promise<Response>,
  signal: AbortSignal,
): Promise<Response> {
  try {
    return await request();
  } catch (error) {
    // Firefox and Safari end requests just before the page goes away, which looks the
    // same as being offline. Wait a moment: if the page is leaving, nothing more happens.
    await orAbort(new Promise((done) => setTimeout(done, 300)), signal);
    console.error("[chatbot]", error);
    throw new ChatError("Couldn't reach the chat. Check your connection.", false);
  }
}

export async function readHeaders(settings: Settings): Promise<Headers> {
  const { headers } = settings;
  return new Headers((typeof headers === "function" ? await headers() : headers) ?? {});
}

/** Reads a reply by its content type: JSON, an event stream or plain text. */
export async function* readReply(
  response: Response,
  signal?: AbortSignal,
): AsyncGenerator<string> {
  const type = (response.headers.get("content-type") ?? "").toLowerCase();
  if (!response.ok) {
    let shown: string | undefined;
    if (type.includes("json")) shown = safeError(await response.json().catch(() => null));
    else void response.body?.cancel();
    throw new ChatError(shown ?? failure(response));
  }
  if (type.includes("text/html")) {
    console.error("[chatbot] The endpoint answered with a web page. Check its address.");
    void response.body?.cancel();
    throw new ChatError(GENERIC);
  }
  if (type.includes("json") && !type.includes("ndjson")) {
    const data = await response.json();
    if (data?.error) throw new ChatError(safeError(data) ?? GENERIC);
    yield textOf(data);
    return;
  }
  if (!type.includes("text/event-stream")) {
    yield* decode(response, signal);
    return;
  }
  for await (const data of events(response, signal)) {
    if (data === "[DONE]") return;
    let chunk: unknown;
    try {
      chunk = JSON.parse(data);
    } catch (error) {
      // Part of the reply is missing. Anything else is a note that isn't for us.
      if (data.startsWith("{")) throw error;
      continue;
    }
    if ((chunk as { error?: unknown } | null)?.error) {
      throw new ChatError(safeError(chunk) ?? GENERIC);
    }
    yield textOf(chunk);
  }
}

export const failure = ({ status }: Response) =>
  status === 429 ? "Too many messages. Wait a moment and try again." : GENERIC;

/** The text in a finished reply or a streamed chunk, in our short form or OpenAI's */
function textOf(data: any): string {
  const choice = data?.choices?.[0];
  const text =
    data?.reply ?? data?.delta ?? choice?.delta?.content ?? choice?.message?.content ?? "";
  return typeof text === "string" ? text : "";
}

/** Only a short plain `error` text is meant for visitors. Objects hold technical details. */
function safeError(data: any): string | undefined {
  const text = data?.error;
  if (typeof text === "string" && text.trim() && text.length <= 200) return text.trim();
  if (text) console.error("[chatbot]", text);
  return undefined;
}

async function* decode(response: Response, signal?: AbortSignal): AsyncGenerator<string> {
  if (!response.body) return;
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  // Not awaited: some browsers never settle this on a broken connection
  const close = () => void reader.cancel().catch(() => {});
  // A handler's own Response doesn't know about our signal
  signal?.addEventListener("abort", close);
  try {
    for (;;) {
      const { done, value } = await reader.read();
      const text = decoder.decode(value, { stream: !done });
      if (text) yield text;
      if (done) return;
    }
  } finally {
    signal?.removeEventListener("abort", close);
    close();
  }
}

/** The data of each server-sent event */
async function* events(response: Response, signal?: AbortSignal): AsyncGenerator<string> {
  let rest = "";
  let data: string[] = [];
  function* take(lines: string[]) {
    for (const line of lines) {
      if (line === "") {
        if (data.length) yield data.join("\n");
        data = [];
      } else if (line.startsWith("data:")) {
        data.push(line.slice(5).replace(/^ /, ""));
      }
    }
  }
  for await (const text of decode(response, signal)) {
    rest += text;
    // A trailing \r may be half of a \r\n
    const held = rest.endsWith("\r") ? "\r" : "";
    const lines = (held ? rest.slice(0, -1) : rest).split(/\r\n|\n|\r/);
    rest = lines.pop()! + held;
    yield* take(lines);
  }
  yield* take([rest.replace(/\r$/, ""), ""]);
}

function abortError() {
  return new DOMException("Stopped", "AbortError");
}

export function orAbort<T>(work: Promise<T>, signal: AbortSignal): Promise<T> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) reject(abortError());
    const onAbort = () => reject(abortError());
    signal.addEventListener("abort", onAbort, { once: true });
    work.then(resolve, reject).finally(() => signal.removeEventListener("abort", onAbort));
  });
}

/** Stops waiting on abort even if a handler ignores the signal */
async function* untilAbort(
  parts: Iterable<string> | AsyncIterable<string>,
  signal: AbortSignal,
): AsyncGenerator<string> {
  const iterator =
    Symbol.asyncIterator in parts ? parts[Symbol.asyncIterator]() : parts[Symbol.iterator]();
  try {
    for (;;) {
      const next = await orAbort(Promise.resolve(iterator.next()), signal);
      if (next.done) return;
      yield next.value;
    }
  } finally {
    Promise.resolve(iterator.return?.()).catch(() => {});
  }
}

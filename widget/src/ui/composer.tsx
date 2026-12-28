import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import type { RefObject } from "preact";
import { readHeaders } from "../api";
import type { Chat, ChatState } from "../chat";
import type { FileRef, Settings } from "../types";
import { safeUrl } from "../url";
import { Icon } from "./icons";

const MOST_FILES = 5;
const MOST_BYTES = 10 * 1024 * 1024;
const FILE_TYPES = "image/*,application/pdf,text/*";
const allowed = (type: string) => /^(image\/|text\/|application\/pdf$)/.test(type);

interface Upload {
  id: number;
  file: File;
  state: "sending" | "done" | "failed";
  ref?: FileRef;
  /** Aborted when it isn't wanted any more */
  control: AbortController;
}
let nextId = 0;

export function Composer({
  chat,
  state,
  settings,
  input,
  open,
}: {
  chat: Chat;
  state: ChatState;
  settings: Settings;
  input: RefObject<HTMLTextAreaElement | null>;
  open: boolean;
}) {
  const [uploads, setUploads] = useState<Upload[]>([]);
  const [problem, setProblem] = useState("");
  const controls = useRef(new Set<AbortController>());
  const picker = useRef<HTMLInputElement>(null);
  const [listening, toggleVoice, stopVoice] = useVoice(chat);
  const busy = state.status !== "idle";
  const sending = uploads.some((u) => u.state === "sending");
  const files = uploads.flatMap((u) => (u.ref ? [u.ref] : []));
  const { old } = chat;
  // The old API was never sent a message without text
  const ready = !sending && (!!state.draft.trim() || (!old && files.length > 0));

  useLayoutEffect(() => {
    const box = input.current!;
    box.style.height = "auto";
    box.style.height = `${Math.min(box.scrollHeight, 140)}px`;
  }, [state.draft, input]);

  // Never listen while the chat is closed or voice is off, and start a new chat without old files
  useEffect(() => {
    if (!open || !settings.voice) stopVoice();
  }, [open, settings.voice, stopVoice]);
  useEffect(() => {
    stopVoice();
    setUploads([]);
    setProblem("");
    const { current } = controls;
    return () => {
      current.forEach((control) => control.abort());
      current.clear();
    };
  }, [state.round, stopVoice]);

  function submit() {
    if (busy || !ready) return;
    stopVoice();
    if (chat.send(state.draft, files)) {
      chat.setDraft("");
      setUploads([]);
      setProblem("");
    }
  }

  async function add(list: FileList | null) {
    const chosen = Array.from(list ?? []);
    const good = chosen.filter((f) => old || (allowed(f.type) && f.size <= MOST_BYTES));
    const taken = old ? good : good.slice(0, MOST_FILES - uploads.length);
    setProblem(
      good.length < chosen.length
        ? "Only images, PDF and text files up to 10 MB."
        : taken.length < good.length
          ? `Up to ${MOST_FILES} files at a time.`
          : "",
    );
    const added = taken.map((file): Upload => ({
      id: nextId++,
      file,
      state: "sending",
      control: new AbortController(),
    }));
    added.forEach((u) => controls.current.add(u.control));
    setUploads((all) => [...all, ...added]);
    const { sessionId } = chat;
    for (const upload of added) {
      // New chat was pressed: the rest belonged to the old one
      if (chat.sessionId !== sessionId) return;
      const { signal } = upload.control;
      if (signal.aborted) continue;
      const sent = old ? old.upload(upload.file, chat.sessionId) : send(upload.file, settings, signal);
      const change = await sent.then(
        (ref): Partial<Upload> => ({ state: "done", ref }),
        (error): Partial<Upload> => {
          if (!signal.aborted) console.error("[chatbot]", error);
          return { state: "failed" };
        },
      );
      setUploads((all) => all.map((u) => (u.id === upload.id ? { ...u, ...change } : u)));
    }
  }

  return (
    <form
      class="composer"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      {uploads.length > 0 && (
        <ul class="uploads">
          {uploads.map((u) => (
            <li key={u.id} class={u.state}>
              <Icon name="file" size={15} />
              <span class="name">{u.file.name}</span>
              <span class="dim">
                {u.state === "sending" ? "Uploading" : u.state === "failed" ? "Failed" : ""}
              </span>
              <button
                type="button"
                class="tool"
                aria-label={`Remove ${u.file.name}`}
                onClick={() => {
                  u.control.abort();
                  setUploads((all) => all.filter((x) => x.id !== u.id));
                }}
              >
                <Icon name="close" size={14} />
              </button>
            </li>
          ))}
        </ul>
      )}
      {problem && (
        <p class="problem-line" role="alert">
          {problem}
        </p>
      )}
      <textarea
        ref={input}
        rows={1}
        dir="auto"
        placeholder="Ask anything"
        aria-label="Message"
        value={state.draft}
        onInput={(e) => {
          stopVoice();
          chat.setDraft(e.currentTarget.value);
        }}
        onKeyDown={(e) => {
          // 229: some browsers send it for the Enter that ends a composition
          if (e.key !== "Enter" || e.shiftKey || e.isComposing || e.keyCode === 229) return;
          if (matchMedia("(pointer: coarse)").matches) return;
          e.preventDefault();
          submit();
        }}
      />
      <div class="row">
        {settings.uploadUrl && (
          <>
            <button
              type="button"
              class="tool"
              aria-label="Attach files"
              onClick={() => picker.current!.click()}
            >
              <Icon name="attach" />
            </button>
            <input
              ref={picker}
              type="file"
              hidden
              multiple
              accept={old?.fileTypes ?? FILE_TYPES}
              onChange={(e) => {
                void add(e.currentTarget.files);
                e.currentTarget.value = "";
              }}
            />
          </>
        )}
        {settings.voice && Speech() && (
          <button
            type="button"
            class={listening ? "tool on" : "tool"}
            aria-label="Speak"
            aria-pressed={listening}
            onClick={toggleVoice}
          >
            <Icon name="mic" />
          </button>
        )}
        {busy ? (
          <button type="button" class="send" aria-label="Stop" onClick={() => chat.stop()}>
            <Icon name="stop" />
          </button>
        ) : (
          <button type="submit" class="send" aria-label="Send" disabled={!ready}>
            <Icon name="send" />
          </button>
        )}
      </div>
    </form>
  );
}

async function send(file: File, settings: Settings, signal: AbortSignal): Promise<FileRef> {
  const headers = await readHeaders(settings);
  // The browser sets its own, with the boundary between the parts
  headers.delete("Content-Type");
  const body = new FormData();
  body.append("file", file);
  const response = await fetch(settings.uploadUrl, {
    method: "POST",
    headers,
    body,
    signal,
  });
  if (!response.ok) throw new Error(`Upload answered ${response.status}`);
  const given = (await response.json())?.url;
  // An empty one would mean this page
  const url = typeof given === "string" && given.trim() ? safeUrl(given) : undefined;
  if (!url) throw new Error("Upload answered without a usable url");
  return { url, name: file.name, type: file.type, size: file.size };
}

// Not in TypeScript's own types
const Speech = (): any => (window as any).SpeechRecognition ?? (window as any).webkitSpeechRecognition;

function useVoice(chat: Chat): [boolean, () => void, () => void] {
  const [listening, setListening] = useState(false);
  const current = useRef<any>(null);
  const stop = useCallback(() => {
    const recognition = current.current;
    current.current = null;
    recognition?.abort();
    setListening(false);
  }, []);
  useEffect(() => stop, [stop]);
  const toggle = () => {
    if (current.current) return stop();
    const recognition = new (Speech())();
    current.current = recognition;
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = document.documentElement.lang || navigator.language;
    const before = chat.state.draft && `${chat.state.draft.trimEnd()} `;
    recognition.onresult = (event: any) => {
      if (current.current !== recognition) return;
      chat.setDraft(before + Array.from(event.results, (r: any) => r[0].transcript).join(""));
    };
    recognition.onend = recognition.onerror = () => {
      if (current.current === recognition) stop();
    };
    try {
      recognition.start();
      setListening(true);
    } catch {
      stop();
    }
  };
  return [listening, toggle, stop];
}

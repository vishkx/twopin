import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import type { Chat, Message } from "../chat";
import { chatLabel, PANEL_ID, type Host } from "../contract";
import type { Settings } from "../types";
import { Composer } from "./composer";
import { Icon, Mark } from "./icons";
import { Question, Reply, useMarkdown } from "./message";

const SMALL = "(max-width: 479.98px), (max-height: 479.98px)";
/** How close to the end still counts as "at the bottom" */
const NEAR = 80;

export interface Opened {
  open: boolean;
  /** Goes up each time the visitor opens the chat, and focus should move in */
  focus: number;
}

export function App({
  host,
  chat,
  settings,
  opened,
}: {
  host: Host;
  chat: Chat;
  settings: Settings;
  opened: Opened;
}) {
  const [state, setState] = useState(chat.state);
  useLayoutEffect(() => chat.subscribe(() => setState(chat.state)), [chat]);
  const { open } = opened;
  const render = useMarkdown(host, open);
  const panel = useRef<HTMLElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const small = useMedia(SMALL);
  const full = small || settings.size === "full";

  // Starts closed so that the first opening is animated too
  const [shown, setShown] = useState(false);
  useLayoutEffect(() => {
    if (open) panel.current!.getBoundingClientRect();
    setShown(open);
  }, [open]);

  const focused = useRef(0);
  useEffect(() => {
    // Only once it is shown: a hidden panel can't take focus
    if (!shown || focused.current === opened.focus) return;
    focused.current = opened.focus;
    // On touch the keyboard would cover the chat straight away
    if (matchMedia("(pointer: coarse)").matches) panel.current!.focus();
    else input.current!.focus();
  }, [opened.focus, shown]);

  useFullScreen(panel, open && full);

  return (
    <section
      id={PANEL_ID}
      ref={panel}
      class={`panel ${settings.size}${full ? " full" : ""}${shown ? " open" : ""}`}
      role="dialog"
      aria-modal={full || undefined}
      aria-label={chatLabel(settings.title)}
      tabIndex={-1}
      onKeyDown={(e) => {
        if (e.key === "Escape" && !e.isComposing) host.close();
        if (e.key === "Tab" && full) keepInside(e, panel.current!);
      }}
    >
      <div class="header">
        <Mark size={22} />
        <h2 dir="auto">{settings.title}</h2>
        {chat.old?.toggleTheme && (
          <button
            type="button"
            class="tool"
            aria-label="Dark theme"
            aria-pressed={settings.theme === "dark"}
            onClick={() => host.update?.({ theme: settings.theme === "dark" ? "light" : "dark" })}
          >
            <Icon name={settings.theme === "dark" ? "sun" : "moon"} />
          </button>
        )}
        <button
          type="button"
          class="tool"
          aria-label="New chat"
          onClick={() => {
            chat.reset();
            input.current!.focus();
          }}
        >
          <Icon name="newChat" />
        </button>
        {full && (
          <button type="button" class="tool" aria-label="Close chat" onClick={() => host.close()}>
            <Icon name="close" />
          </button>
        )}
      </div>
      <Log key={state.loads} {...{ chat, state, settings, render, open, input }} />
      <Composer {...{ chat, state, settings, input, open }} />
      <p class="note">AI replies can be wrong.</p>
      <Announcer state={state} panel={panel} />
    </section>
  );
}

function Log({
  chat,
  state,
  settings,
  render,
  open,
  input,
}: {
  chat: Chat;
  state: Chat["state"];
  settings: Settings;
  render: ReturnType<typeof useMarkdown>;
  open: boolean;
  input: { current: HTMLTextAreaElement | null };
}) {
  const log = useRef<HTMLDivElement>(null);
  /** Whether the view follows the reply */
  const follow = useRef(true);
  /** Where we last scrolled to */
  const put = useRef(0);
  const [away, setAway] = useState(false);
  const { messages, status, notice } = state;
  const turns = byQuestion(messages);
  // The newest question gets room below it, so it sits at the top while its reply fills in
  const newest = turns.length ? turns[turns.length - 1][0].id : "";
  const first = useRef(newest);

  const toEnd = () => {
    const box = log.current!;
    box.scrollTop = box.scrollHeight;
    put.current = box.scrollTop;
    follow.current = true;
    setAway(false);
  };

  const before = useRef(newest);
  const moved = newest !== before.current;
  if (moved) follow.current = true;
  useLayoutEffect(() => {
    const box = log.current!;
    const atEnd = box.scrollHeight - box.scrollTop - box.clientHeight < 2;
    // The visitor scrolled up a moment ago and the scroll event hasn't come yet
    if (follow.current && !moved && box.scrollTop < put.current - 2 && !atEnd) {
      follow.current = false;
      setAway(true);
    }
    if (open && follow.current) toEnd();
    before.current = newest;
  }, [state, open, render, moved, newest]);

  useLayoutEffect(() => {
    const box = log.current!;
    const observer = new ResizeObserver(() => {
      box.style.setProperty("--room", `${box.clientHeight - 28}px`);
      if (follow.current) toEnd();
    });
    observer.observe(box);
    return () => observer.disconnect();
  }, []);

  return (
    <div class="log-frame">
      <div
        class="log"
        ref={log}
        tabIndex={0}
        role="group"
        aria-label="Messages"
        onScroll={(e) => {
          const box = e.currentTarget;
          const near = box.scrollHeight - box.scrollTop - box.clientHeight < NEAR;
          follow.current = near;
          setAway(!near);
        }}
      >
        {!messages.length && !notice && (
          <div class="empty">
            <Mark size={34} />
            {chat.old && render ? (
              // The old widget formatted its first message too
              <div class="greeting text" dir="auto">
                {render(settings.greeting, false) as any}
              </div>
            ) : (
              <p class="greeting" dir="auto">
                {settings.greeting}
              </p>
            )}
            {settings.suggestions.map((text) => (
              <button
                type="button"
                class="suggestion"
                dir="auto"
                onClick={() => {
                  chat.setDraft(text);
                  input.current!.focus();
                }}
              >
                {text}
                <Icon name="arrow" size={16} />
              </button>
            ))}
          </div>
        )}
        {turns.map((turn, i) => {
          const last = i === turns.length - 1;
          return (
            <div key={turn[0].id} class={last && newest !== first.current ? "turn roomy" : "turn"}>
              {turn.map((message, n) =>
                message.role === "user" ? (
                  <Question key={message.id} message={message} />
                ) : (
                  <Reply
                    key={`reply${n}`}
                    message={message}
                    chat={chat}
                    render={render}
                    replying={last && status === "replying"}
                    last={last && status === "idle" && !chat.old}
                  />
                ),
              )}
              {last && status !== "idle" && <Mark size={24} busy />}
              {last && notice && <NoticeCard notice={notice} onRetry={() => chat.retry()} />}
            </div>
          );
        })}
        {!turns.length && notice && <NoticeCard notice={notice} onRetry={() => chat.retry()} />}
      </div>
      {away && (
        <button type="button" class="tool to-end" aria-label="Scroll to bottom" onClick={toEnd}>
          <Icon name="down" size={16} />
        </button>
      )}
    </div>
  );
}

function NoticeCard({
  notice,
  onRetry,
}: {
  notice: NonNullable<Chat["state"]["notice"]>;
  onRetry: () => void;
}) {
  return (
    <div class={`notice ${notice.kind}`} role={notice.kind === "error" ? "alert" : "status"}>
      {notice.text}
      {notice.retry && (
        <button type="button" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  );
}

/** Tells screen readers about a reply once, not word by word */
function Announcer({
  state,
  panel,
}: {
  state: Chat["state"];
  panel: { current: HTMLElement | null };
}) {
  const [text, setText] = useState("");
  const before = useRef(state.status);
  useEffect(() => {
    const was = before.current;
    before.current = state.status;
    if (state.status === "waiting") setText("Replying");
    else if (state.status === "idle" && was !== "idle") {
      const last = state.messages[state.messages.length - 1];
      // The text as shown, without Markdown's symbols
      const shown = panel.current!.querySelectorAll<HTMLElement>(".turn:last-of-type .reply .text");
      setText(
        last?.role === "assistant" ? Array.from(shown, (reply) => reply.innerText).join("\n") : "",
      );
    }
  }, [state, panel]);
  return (
    <div class="sr" role="log" aria-label="Latest reply">
      {text}
    </div>
  );
}

function byQuestion(messages: Message[]): Message[][] {
  const turns: Message[][] = [];
  for (const message of messages) {
    if (message.role === "user" || !turns.length) turns.push([message]);
    else turns[turns.length - 1].push(message);
  }
  return turns;
}

function useMedia(query: string): boolean {
  const [matches, setMatches] = useState(() => matchMedia(query).matches);
  useEffect(() => {
    const media = matchMedia(query);
    const update = () => setMatches(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, [query]);
  return matches;
}

/** Stops the page behind from scrolling, and keeps the panel above a phone's keyboard */
function useFullScreen(panel: { current: HTMLElement | null }, on: boolean) {
  useLayoutEffect(() => {
    if (!on) return;
    const page = document.documentElement;
    const overflow = page.style.overflow;
    const box = panel.current!;
    // Also lets go when the page itself hides or removes the chat
    const lock = () => {
      page.style.overflow = box.getClientRects().length ? "hidden" : overflow;
    };
    lock();
    const observer = new ResizeObserver(lock);
    observer.observe(box);
    const view = window.visualViewport;
    const fit = () => {
      box.style.top = `${view!.offsetTop}px`;
      box.style.height = `${view!.height}px`;
    };
    if (view) {
      fit();
      view.addEventListener("resize", fit);
      view.addEventListener("scroll", fit);
    }
    return () => {
      observer.disconnect();
      page.style.overflow = overflow;
      box.style.top = box.style.height = "";
      view?.removeEventListener("resize", fit);
      view?.removeEventListener("scroll", fit);
    };
  }, [on, panel]);
}

function keepInside(event: KeyboardEvent, panel: HTMLElement) {
  const stops = Array.from(
    panel.querySelectorAll<HTMLElement>("button:not(:disabled), a[href], textarea, [tabindex='0']"),
  ).filter((element) => element.getClientRects().length);
  const active = (panel.getRootNode() as ShadowRoot).activeElement;
  const edge = event.shiftKey ? stops[0] : stops[stops.length - 1];
  if (active === edge || (event.shiftKey && active === panel)) {
    event.preventDefault();
    (event.shiftKey ? stops[stops.length - 1] : stops[0]).focus();
  }
}

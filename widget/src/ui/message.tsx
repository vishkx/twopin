import { Component, h } from "preact";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import type { Chat, Message } from "../chat";
import type { Host } from "../contract";
import type { RenderMarkdown } from "../markdown";
import { safeUrl } from "../url";
import { useCopy } from "./copy";
import { Icon } from "./icons";

function Code({ text, lang }: { text: string; lang: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [copied, copy] = useCopy(text, () => box.current);
  return (
    <div class="code" ref={box}>
      <div class="code-head">
        <span>{lang || "code"}</span>
        <button type="button" class="tool" aria-label="Copy code" onClick={copy}>
          <Icon name={copied ? "done" : "copy"} size={15} />
        </button>
      </div>
      <pre tabIndex={0} dir="ltr">
        <code>{text}</code>
      </pre>
    </div>
  );
}

/** While a reply grows, only its last block changes. The others are left alone. */
class Block extends Component<{ raw: string; draw: () => any }> {
  shouldComponentUpdate(next: { raw: string }) {
    return next.raw !== this.props.raw;
  }
  render() {
    return this.props.draw();
  }
}

/** Loads the Markdown part when the chat opens. Until then, or if it can't load, replies show as plain text. */
export function useMarkdown(host: Host, open: boolean): RenderMarkdown | undefined {
  const [render, setRender] = useState<RenderMarkdown>();
  useEffect(() => {
    if (!open || render) return;
    host.loadMarkdown().then(
      ({ createRenderer }) => {
        const ready = createRenderer(h, { Code, Block });
        setRender(() => ready);
      },
      (error) => console.error("[chatbot]", error),
    );
  }, [host, open, render]);
  return render;
}

export function Question({ message }: { message: Message }) {
  return (
    <div class="question">
      <span class="sr">You said: </span>
      <div dir="auto">{message.text}</div>
      {message.files?.map((file) => {
        const url = safeUrl(file.url);
        return (
          <a class="file" href={url} target="_blank" rel="noopener noreferrer nofollow">
            <Icon name="file" size={15} />
            <span>{file.name}</span>
          </a>
        );
      })}
    </div>
  );
}

export function Reply({
  message,
  chat,
  render,
  replying,
  last,
}: {
  message: Message;
  chat: Chat;
  render?: RenderMarkdown;
  replying: boolean;
  last: boolean;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [copied, copy] = useCopy(message.text, () => box.current);
  // Typing or a new reply must not format the older replies again
  const formatted = useMemo(
    () => render?.(message.text, replying) as any,
    [render, message.text, replying],
  );
  return (
    <div class="reply" ref={box}>
      <span class="sr">Reply: </span>
      <div class="text" dir="auto">
        {formatted ?? <p class="plain">{message.text}</p>}
      </div>
      {!replying && (
        <div class="tools">
          <button type="button" class="tool" aria-label="Copy reply" onClick={copy}>
            <Icon name={copied ? "done" : "copy"} size={16} />
          </button>
          {last && (
            <button type="button" class="tool" aria-label="Try again" onClick={() => chat.retry()}>
              <Icon name="retry" size={16} />
            </button>
          )}
        </div>
      )}
    </div>
  );
}

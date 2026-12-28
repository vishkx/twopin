import { Lexer, type Token, type Tokens } from "marked";
import { safeUrl } from "./url";

type Node = unknown;
/** Preact's `h`, passed in so this file doesn't bring its own copy */
export type H = (type: any, props: any, ...children: any[]) => any;

export interface Parts {
  /** A code block with its copy button */
  Code: any;
  /** Redraws only when `raw` changes */
  Block: any;
}

export type RenderMarkdown = (text: string, replying: boolean) => Node[];

/**
 * Turns Markdown into elements. No HTML string is ever inserted: raw HTML in a
 * reply shows as text, so a reply can't run code on the site.
 */
export function createRenderer(h: H, { Code, Block }: Parts): RenderMarkdown {
  let biggest = 1;
  let depth = 0;
  const inline = (tokens: Token[] = []): Node[] => tokens.map(one);
  const wrap = (tag: string, token: { tokens?: Token[] }) => h(tag, null, ...inline(token.tokens));

  function one(token: Token): Node {
    if (++depth > MAX_DEPTH) throw new Error("Nested too deeply");
    const node = draw(token);
    depth--;
    return node;
  }

  function draw(token: Token): Node {
    switch (token.type) {
      case "paragraph":
        return wrap("p", token);
      case "strong":
      case "em":
      case "del":
        return wrap(token.type, token);
      case "heading":
        // The chat's title is an h2, so a reply's biggest heading is an h3
        return wrap(`h${Math.min(token.depth - biggest + 3, 6)}`, token);
      case "blockquote":
        return wrap("blockquote", token);
      case "br":
        return h("br", null);
      case "hr":
        return h("hr", null);
      case "space":
      case "def":
        return null;
      case "code":
        return h(Code, { text: token.text, lang: (token.lang ?? "").split(/\s/)[0] });
      case "codespan":
        return h("code", null, token.text);
      case "link":
        return link(token.href, inline(token.tokens));
      case "image":
        // Loading a remote image can leak the chat to whoever hosts it
        return link(token.href, [decodeEntities(token.text) || "Image"]);
      case "list": {
        const { ordered, start, items } = token as Tokens.List;
        return h(
          ordered ? "ol" : "ul",
          ordered && start !== 1 ? { start } : null,
          ...items.map((item) => h("li", item.task ? { class: "task" } : null, ...inline(item.tokens))),
        );
      }
      case "checkbox":
        return h("input", { type: "checkbox", checked: token.checked, disabled: true });
      case "table": {
        const { header, rows } = token as Tokens.Table;
        const cell = (tag: string) => (c: Tokens.TableCell) =>
          h(tag, c.align ? { style: { textAlign: c.align } } : null, ...inline(c.tokens));
        return h(
          "div",
          { class: "table", tabIndex: 0, role: "group", "aria-label": "Table" },
          h(
            "table",
            null,
            h("thead", null, h("tr", null, ...header.map(cell("th")))),
            h("tbody", null, ...rows.map((row) => h("tr", null, ...row.map(cell("td"))))),
          ),
        );
      }
      case "html":
        return /^<br\s*\/?>\s*$/i.test(token.raw) ? h("br", null) : token.raw;
      case "text":
        return "tokens" in token && token.tokens
          ? h("span", null, ...inline(token.tokens))
          : decodeEntities(token.text);
      case "escape":
        return token.text;
      default:
        return token.raw;
    }
  }

  function link(href: string, children: Node[]): Node {
    const url = safeUrl(decodeEntities(href));
    if (!url) return h("span", null, ...children);
    return h(
      "a",
      { href: url, target: "_blank", rel: "noopener noreferrer nofollow" },
      ...children,
    );
  }

  return (text, replying) => {
    // A reply that can't be formatted still has to be readable, now and after a reload
    const plain = () => [h("p", { class: "plain" }, text)];
    if (TOO_NESTED.test(text)) return plain();
    try {
      const all = new Lexer({ gfm: true, breaks: true }).lex(replying ? settle(text) : text);
      const tokens = all.filter((token) => token.type !== "space" && token.type !== "def");
      const top = Math.min(6, ...tokens.map((t) => (t.type === "heading" ? t.depth : 6)));
      // Link addresses at the end of a reply change the blocks before them
      const links = all.map((token) => (token.type === "def" ? token.raw : "")).join("");
      return tokens.map((token, i) =>
        h(Block, {
          key: i,
          raw: top + links + token.raw,
          draw: () => {
            biggest = top;
            depth = 0;
            try {
              return one(token);
            } catch {
              return h("p", { class: "plain" }, token.raw);
            }
          },
        }),
      );
    } catch {
      return plain();
    }
  };
}

const MAX_DEPTH = 40;
export const TOO_NESTED = /^(?:[ \t]*(?:[>*+-]|\d{1,9}[.)])){40}/m;

const NAMED = new Map([
  ["amp", "&"],
  ["lt", "<"],
  ["gt", ">"],
  ["quot", '"'],
  ["apos", "'"],
  ["nbsp", "\u00a0"],
]);

function decodeEntities(text: string): string {
  return text.replace(/&(?:#(\d{1,7})|#x([\da-f]{1,6})|(\w+));/gi, (all, dec, hex, name) => {
    if (name) return NAMED.get(name) ?? all;
    const code = dec ? Number(dec) : parseInt(hex, 16);
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : all;
  });
}

/** Closes or hides formatting that is still being written, so its symbols never show. */
export function settle(text: string): string {
  const lines = text.split("\n");
  let fence = "";
  let start = 0;
  lines.forEach((line, i) => {
    const mark = /^\s*(`{3,}|~{3,})/.exec(line)?.[1];
    if (fence) {
      if (mark && mark[0] === fence[0] && mark.length >= fence.length && line.trim() === mark) {
        fence = "";
        start = i + 1;
      }
    } else if (mark) fence = mark;
    else if (!line.trim() && i < lines.length - 1) start = i + 1;
  });
  if (fence) {
    // Inside a code block only a half-written end mark needs hiding
    return /^\s*(`{1,}|~{1,})$/.test(lines[lines.length - 1]) && lines.length > 1
      ? lines.slice(0, -1).join("\n")
      : text;
  }

  const done = lines.slice(0, start);
  const tail = lines.slice(start);
  // One line break doesn't end a block yet
  if (tail.length > 1 && !tail[tail.length - 1].trim()) tail.pop();
  // A table shows once its divider row has as many columns as its header
  if (/^\s*\|/.test(tail[0] ?? "")) {
    const columns = (row = "") => row.trim().replace(/\\\|/g, "").split("|").length;
    const divided = /^\s*\|[\s:|-]*-[\s:|-]*\|\s*$/.test(tail[1] ?? "");
    if (!divided || columns(tail[0]) !== columns(tail[1])) return done.join("\n");
  }
  // A line with only a list, heading, quote, code or underline mark so far
  if (/^\s*([-*+_=]+|#{1,6}|\d+[.)]?|>+|`{1,3}\w*|~{1,3})\s*$/.test(tail[tail.length - 1] ?? "")) tail.pop();

  let end = tail.join("\n");
  const code = (end.match(/`/g) ?? []).length % 2 === 1;
  if (code) {
    end = end.endsWith("`") ? end.slice(0, -1) : `${end}\``;
  } else {
    end = end
      .replace(/!?\[([^\]\n]*)\]\([^)\n]*$/, "$1")
      .replace(/!?\[([^\]\n]*)$/, "$1")
      .replace(/([^~])~$/, "$1");
    end = closeMarks(end);
  }
  return [...done, end].join("\n");
}

/** Adds the end marks that open *, _ and ~~ still need */
function closeMarks(text: string): string {
  let open: { mark: string; count: number }[] = [];
  for (let i = 0; i < text.length; i++) {
    const mark = text[i];
    if (mark === "\\") i++;
    else if (mark === "`") {
      const end = text.indexOf("`", i + 1);
      if (end > 0) i = end;
    } else if (mark === "\n") {
      // Formatting never runs on into the next list item or table row
      if (/^\s*([-*+]\s|\d+[.)]\s|\|)/.test(text.slice(i + 1, i + 20))) open = [];
    } else if (mark === "*" || mark === "_" || mark === "~") {
      const start = i;
      while (text[i + 1] === mark) i++;
      let count = i - start + 1;
      if (mark === "~" && count !== 2) continue;
      const before = text[start - 1] ?? " ";
      const after = text[i + 1] ?? " ";
      const inWord = mark === "_" && /\w/.test(before) && /\w/.test(after);
      if (inWord) continue;
      if (/\S/.test(before)) {
        for (let last = open[open.length - 1]; count && last?.mark === mark; last = open[open.length - 1]) {
          const used = Math.min(count, last.count);
          count -= used;
          last.count -= used;
          if (!last.count) open.pop();
        }
      }
      if (count && /\S/.test(after)) open.push({ mark, count });
      // Marks at the very end that close nothing are about to open something
      else if (count && i === text.length - 1) text = text.slice(0, text.length - count);
    }
  }
  // Nobody writes this many. Closing them all would take the browser seconds.
  if (!open.length || open.length > 10) return text;
  const ends = open.reverse().map(({ mark, count }) => mark.repeat(count));
  return text.trimEnd() + ends.join("");
}

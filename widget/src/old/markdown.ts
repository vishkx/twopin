import { Marked } from "marked";
import { TOO_NESTED, type H, type Parts, type RenderMarkdown } from "../markdown";
import { safeUrl } from "../url";

const SAFE =
  "p br b i em strong del s a ul ol li code pre h1 h2 h3 h4 h5 h6 blockquote hr img span div table thead tbody tr td th".split(
    " ",
  );
/** Their content isn't meant to be read */
const DROPPED = "script style template iframe object embed noscript svg math title head".split(" ");
/** Other real tags. Of these only the content is kept. The rest, such as <MyComponent>, shows as text. */
const OTHER =
  "html body section article aside nav main header footer address center font big u ins strike small sup sub mark abbr cite q kbd samp var time tt dl dt dd figure figcaption picture source details summary button form label fieldset legend caption colgroup col tfoot".split(
    " ",
  );
const TAG = `</?(${[...SAFE, ...OTHER, "script", "style", "head"].join("|")})(?=[\\s/>])[^>]*>`;
const STARTS = new RegExp(`^\\s*${TAG}`, "i");
const HAS = new RegExp(TAG, "i");
const LEAD = /^(\s*(<!--[^]*?-->|<!doctype[^>]*>))+/i;
const MARKDOWN = /`|\*\*|__|\]\(|^\s{0,3}(#{1,6}|[-*+]|\d{1,9}[.)])\s|^\s*\|.*\|\s*$/m;

/** HTML as the old widget saw it, or Markdown that may have some HTML in it */
function toHtml(text: string): string {
  const plain = text.replace(LEAD, "");
  if (STARTS.test(plain) || (HAS.test(text) && !MARKDOWN.test(text))) return text;
  // Markdown takes indented lines for code, but indented tags are just tidy HTML
  const source = text.includes("```") ? text : text.replace(/^[ \t]+(?=<\/?[a-z])/gim, "");
  return marked.parse(source) as string;
}
const MAX_DEPTH = 60;

const marked = new Marked({
  gfm: true,
  breaks: true,
  renderer: {
    // Anything that isn't plain formatting shows as text, such as <MyComponent>
    html: ({ text }) => (STARTS.test(text) ? text : escape(text)),
  },
});
const escape = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/**
 * The old widget's replies can be HTML. It is parsed into a separate document, where nothing
 * loads or runs, and only what is on the list above is built again as our own elements.
 */
export function createRenderer(h: H, { Code }: Parts): RenderMarkdown {
  let biggest = 1;

  const inside = (node: Node, depth: number): any[] =>
    Array.from(node.childNodes, (child) => build(child, depth + 1));

  function build(node: Node, depth: number): any {
    if (node.nodeType === Node.TEXT_NODE) return node.nodeValue;
    if (!(node instanceof Element)) return null;
    const tag = node.localName;
    if (DROPPED.includes(tag)) return null;
    if (depth > MAX_DEPTH) return node.textContent;
    const title = node.getAttribute("title") ?? undefined;
    if (/^h[1-6]$/.test(tag)) {
      // The chat's title is an h2, so a reply's biggest heading is an h3
      return h(`h${Math.min(Number(tag[1]) - biggest + 3, 6)}`, null, ...inside(node, depth));
    }
    switch (tag) {
      case "br":
      case "hr":
        return h(tag, null);
      case "pre": {
        const lang = /(?:^|\s)language-(\S+)/.exec(node.querySelector("code")?.className ?? "");
        return h(Code, { text: (node.textContent ?? "").replace(/\n$/, ""), lang: lang?.[1] ?? "" });
      }
      case "a": {
        const href = node.getAttribute("href")?.trim() ?? "";
        const url = /^(tel|sms|callto):/i.test(href) ? href : href && safeUrl(href);
        if (!url) return h("span", null, ...inside(node, depth));
        // Links within the site open in the same tab, as they did
        const here =
          url.startsWith(`${location.origin}/`) && node.getAttribute("target") !== "_blank";
        const away = here ? {} : { target: "_blank", rel: "noopener noreferrer nofollow" };
        return h("a", { href: url, title, ...away }, ...inside(node, depth));
      }
      case "img": {
        const src = node.getAttribute("src") ?? "";
        const alt = node.getAttribute("alt") ?? "";
        const url = /^data:image\//i.test(src) ? src : src && safeUrl(src);
        return url && !url.startsWith("mailto:") ? h("img", { src: url, alt, title }) : alt;
      }
      case "input":
        // Task lists
        return node.getAttribute("type") === "checkbox"
          ? h("input", { type: "checkbox", checked: node.hasAttribute("checked"), disabled: true })
          : null;
      case "ol":
        return h("ol", { start: Number(node.getAttribute("start")) || undefined }, ...inside(node, depth));
      case "li": {
        const task = node.querySelector(":scope > input, :scope > p > input");
        return h("li", task ? { class: "task" } : null, ...inside(node, depth));
      }
      case "td":
      case "th": {
        const align = /^(left|right|center)$/.exec(node.getAttribute("align") ?? "")?.[0];
        return h(tag, align ? { style: { textAlign: align } } : null, ...inside(node, depth));
      }
      case "table":
        return h(
          "div",
          { class: "table", tabIndex: 0, role: "group", "aria-label": "Table" },
          h("table", null, ...inside(node, depth)),
        );
      default:
        return h(SAFE.includes(tag) ? tag : "span", null, ...inside(node, depth));
    }
  }

  return (text) => {
    try {
      if (TOO_NESTED.test(text)) throw new Error("Nested too deeply");
      const { body } = new DOMParser().parseFromString(toHtml(text), "text/html");
      biggest = Math.min(
        6,
        ...Array.from(body.querySelectorAll("h1,h2,h3,h4,h5,h6"), (x) => Number(x.localName[1])),
      );
      return inside(body, 0);
    } catch {
      return [h("p", { class: "plain" }, text)];
    }
  };
}

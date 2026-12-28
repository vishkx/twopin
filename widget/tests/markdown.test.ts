import { expect, test } from "bun:test";
import { createRenderer, settle } from "../src/markdown";
import { safeUrl } from "../src/url";

type El = { tag: any; props: any; kids: any[] };
const Code = "code-block";
const h = (tag: any, props: any, ...kids: any[]): any =>
  tag === "BLOCK" ? props.draw() : ({ tag, props, kids } as El);
const render = createRenderer(h, { Code, Block: "BLOCK" });

/** Elements as <tag>, text as [text], so the two can't be confused */
const show = (n: any): string =>
  n == null || n === false
    ? ""
    : typeof n === "string"
      ? `[${n}]`
      : Array.isArray(n)
        ? n.map(show).join("")
        : `<${n.tag}${n.props?.href ? ` ${n.props.href}` : ""}${n.tag === Code ? ` ${n.props.lang}:${n.props.text}` : ""}>${n.kids.map(show).join("")}</>`;
const md = (text: string, replying = false) => show(render(text, replying));

test("common formatting", () => {
  expect(md("# Hi\n\n**b** *i* `c&<`")).toBe("<h3>[Hi]</><p><strong>[b]</>[ ]<em>[i]</>[ ]<code>[c&<]</></>");
  expect(md("```js\na < b\n```")).toBe("<code-block js:a < b></>");
  expect(md("- a\n- b")).toBe("<ul><li><span>[a]</></><li><span>[b]</></></>");
  expect(md("|a|\n|-|\n|b|")).toContain("<td>[b]</>");
  expect(md("a &amp; b &lt;i&gt; &#39;")).toBe("<p>[a & b <i> ']</>");
  expect(md("a<br>b")).toBe("<p>[a]<br></>[b]</>");
});

const ALLOWED = new Set(
  "p strong em del h3 h4 h5 h6 blockquote br hr code a ul ol li input div table thead tbody tr th td span code-block".split(" "),
);
test.each([
  '<img src=x onerror="alert(1)">',
  "<script>alert(1)</script>",
  "**a** <iframe srcdoc='<script>alert(1)</script>'></iframe>",
  "<!-- ```js\nx\n```\n\n**b** <iframe srcdoc='x'></iframe>",
  "<title>```js\nx\n```\n\n<a href='javascript:alert(1)'>x</a>",
  "<style>*{display:none}</style>",
  "<svg onload=alert(1)>",
  "[x](javascript:alert(1)) [y](JaVaScRiPt&colon;alert(1)) [z](&#106;avascript:alert(1))",
  "[x](data:text/html,<script>1</script>) [y](vbscript:x) <javascript:alert(1)>",
  "![x](javascript:alert(1)) ![x](https://evil.test/?q=secret)",
  "[x]: javascript:alert(1)\n\n[x]",
  "|<img src=x onerror=alert(1)>|\n|-|\n|<script>x</script>|",
])("attack %#: only safe elements and links", (text) => {
  for (const replying of [false, true]) {
    const walk = (n: any) => {
      if (Array.isArray(n)) return n.forEach(walk);
      if (!n || typeof n === "string") return;
      expect(ALLOWED.has(n.tag)).toBe(true);
      for (const key of Object.keys(n.props ?? {})) expect(key).not.toMatch(/^on|srcdoc|innerHTML/i);
      if (n.props?.href) expect(n.props.href).toMatch(/^(https?|mailto):/);
      n.kids.forEach(walk);
    };
    walk(render(text, replying));
  }
});

test("a reply that starts with ## has no gap in its heading levels", () => {
  expect(md("## A\n\n### B")).toBe("<h3>[A]</><h4>[B]</>");
});

test("links", () => {
  expect(md("[a](https://a.test/?a=1&amp;b=2)")).toContain("<a https://a.test/?a=1&b=2>");
  expect(safeUrl("java\nscript:alert(1)")).toBeUndefined();
  expect(safeUrl("mailto:a@b.test")).toBe("mailto:a@b.test");
});

test("symbols of unfinished formatting never show while replying", () => {
  const text =
    "# Title\n\nSome **bold words** and *soft ones*, `code` and ~~old~~ [a link](https://a.test).\n\n- one **x**\n- two\n\n1. __first__ _one_ ***both***\n\n| a | b |\n|---|---|\n| 1 | 2 |\n\n> quote\n\n```js\nlet a\n```\n\nEnd";
  for (let i = 1; i <= text.length; i++) {
    const out = md(text.slice(0, i), true);
    const words = [...out.matchAll(/\[([^[]*?)\](?=<|\[|$)/g)].map((m) => m[1]).join(" ");
    expect(`${i}: ${words}`).toBe(`${i}: ${words.replace(/[*_`~#|>]|\]\(|https:/g, "")}`);
  }
  expect(settle(text)).toBe(text);
});

test("ordinary symbols survive", () => {
  for (const text of ["2 * 3 is 6", "snake_case_name", "* one\n* two", "a \\* b", "a_b_c", "5 > 3", "cost: $5", "C# is fun"]) {
    expect(settle(text)).toBe(text);
  }
});

test("one open mark after a loose one is still closed", () => {
  expect(settle("1 * 2 and *it")).toBe("1 * 2 and *it*");
  expect(settle("**bold*")).toBe("**bold**");
});

test.each(["> ", ">", "- ", "1. ", "*a ", "**a *b ", "["])("endless %j stays readable", (mark) => {
  const text = mark.repeat(5000) + "end";
  const start = performance.now();
  for (const replying of [true, false]) expect(md(text, replying)).toContain("end");
  expect(performance.now() - start).toBeLessThan(2000);
});

test("odd entities are plain text", () => {
  expect(md("&constructor; &toString;")).toBe("<p>[&constructor; &toString;]</>");
});

test("a link address that arrives last redraws the block before it", () => {
  const raw = (text: string) => {
    const seen: string[] = [];
    createRenderer((tag, props) => (tag === "BLOCK" ? seen.push(props.raw) : null), { Code, Block: "BLOCK" })(text, false);
    return seen[0];
  };
  expect(raw("[a][1]\n\n[1]: https://a.test")).not.toBe(raw("[a][1]\n\n"));
});

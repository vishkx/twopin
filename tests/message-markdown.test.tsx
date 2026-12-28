import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { MessageMarkdown } from "../src/components/message-markdown";

const render = (text: string) =>
  renderToStaticMarkup(<MessageMarkdown>{text}</MessageMarkdown>);

test.each([
  ["iframe", '**b** <iframe srcdoc="<script>top.x=1</script>"></iframe>'],
  ["script", "**b** <script>top.x=1</script>"],
  ["img", '**b** <img src=x onerror="top.x=1">'],
  ["style", "<style>*{display:none}</style>\n\n**b**"],
])("raw <%s> in a reply never becomes an element", (tag, text) => {
  const html = render(text);
  expect(html).not.toContain(`<${tag}`);
  expect(html).toContain(`&lt;${tag}`);
  expect(html).toContain("<strong>b</strong>");
});

test("a javascript: link loses its address", () => {
  expect(render("[x](javascript:alert(1))")).not.toContain("javascript:");
});

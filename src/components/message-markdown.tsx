import Markdown from "react-markdown";
import rehypeMathjax from "rehype-mathjax";
import remarkGfm from "remark-gfm";

/**
 * Renders a reply's Markdown. Raw HTML stays visible as text. Don't add rehype-raw
 * here: a reply could then run code on the site that embeds the widget.
 */
export function MessageMarkdown({ children }: { children: string }) {
  return (
    <Markdown
      rehypePlugins={[rehypeMathjax]}
      remarkPlugins={[remarkGfm]}
      className="prose-reset space-y-4"
    >
      {children}
    </Markdown>
  );
}

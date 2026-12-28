import { gzipSync } from "node:zlib";
import { readFileSync } from "node:fs";

const kb = (file: string) =>
  gzipSync(readFileSync(new URL(`../dist/${file}`, import.meta.url))).length / 1000;
const loader = kb("v1.js");
const limits: [string, number, number][] = [
  ["v1.js", loader, 4],
  ["Opening the chat (v1.js + core)", loader + kb("v1/core.js"), 25],
  ["Markdown", kb("v1/markdown.js"), 23],
  ["Old embeds: script", kb("sdk/embed-chatbot.js"), 5],
  ["Old embeds: core", kb("sdk/v1/old.js"), 25],
  ["Old embeds: Markdown", kb("sdk/v1/old-markdown.js"), 25],
];
for (const [name, size, limit] of limits) {
  const ok = size <= limit;
  console.log(`${ok ? "ok  " : "OVER"} ${name}: ${size.toFixed(1)} KB of ${limit} KB`);
  if (!ok) process.exitCode = 1;
}

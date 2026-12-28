import { expect, test } from "bun:test";
import { buildUsageSnippet } from "../src/lib/usage-snippet";

const api = {
  url: "https://api.example.com",
  token: "public-token",
  sessionId: "abc12345",
  upload_url: "https://api.example.com/abc12345/file_upload",
  session_chat_history_url: "https://api.example.com/abc12345/chat_history",
};

test("the copied code never carries this visitor's session", () => {
  const snippet = buildUsageSnippet({ size: "md", api });
  expect(snippet).not.toContain("abc12345");
  expect(snippet).not.toContain("sessionId");
  expect(snippet).toContain('"url": "https://api.example.com"');
  expect(snippet).toContain('"token": "public-token"');
  expect(snippet).toContain('"size": "md"');
});

test("a value can't close the script tag", () => {
  const snippet = buildUsageSnippet({ initialMessage: "</script><b>" });
  expect(snippet.match(/<\/script>/g)).toHaveLength(2);
});

import { expect, test } from "bun:test";
import { resolveSettings } from "../src/settings";

const resolve = (...sources: Record<string, unknown>[]) => {
  const problems: string[] = [];
  return { settings: resolveSettings(sources, (p) => problems.push(p)), problems };
};

test("only an endpoint is needed", () => {
  const { settings, problems } = resolve({ endpoint: "/api/chat" });
  expect(settings).toMatchObject({
    endpoint: "/api/chat",
    title: "Chat",
    theme: "auto",
    position: "bottom-right",
    size: "md",
    storage: "tab",
    voice: true,
    font: "",
  });
  expect(problems).toEqual([]);
});

test("a later source wins", () => {
  expect(resolve({ title: "A", size: "lg" }, { title: "B" }).settings).toMatchObject({
    title: "B",
    size: "lg",
  });
});

test("a wrong value is reported and keeps the default", () => {
  const { settings, problems } = resolve({ size: "huge", voice: "maybe", title: 5 });
  expect(settings).toMatchObject({ size: "md", voice: true, title: "Chat" });
  expect(problems).toHaveLength(3);
});

test("attributes are text", () => {
  const { settings } = resolve({ voice: "false", suggestions: "One | Two||Three|Four|Five" });
  expect(settings.voice).toBe(false);
  expect(settings.suggestions).toEqual(["One", "Two", "Three", "Four"]);
});

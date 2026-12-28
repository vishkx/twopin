import { createHash } from "node:crypto";
import { cpSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { build } from "vite";

const dir = resolve(import.meta.dir, "..");
const out = resolve(dir, "dist");

const NOTICE = "/*! Twopin, MIT licence. Credits: https://twopin.vishkx.com/licences.txt */\n";

/** Each file stands alone: none of them imports another */
async function one(entry: string, file: string, format: "es" | "iife", version = "") {
  await build({
    root: dir,
    configFile: false,
    logLevel: "warn",
    define: { __VERSION__: JSON.stringify(version) },
    build: {
      outDir: out,
      emptyOutDir: false,
      target: ["es2021", "safari15.4"],
      copyPublicDir: false,
      rollupOptions: {
        input: resolve(dir, "src", entry),
        preserveEntrySignatures: format === "es" ? "strict" : false,
        output: { format, entryFileNames: file },
      },
    },
  });
  // Minifying drops comments, and the licence has to travel with the code
  const code = readFileSync(resolve(out, file), "utf8");
  writeFileSync(resolve(out, file), NOTICE + code);
  return NOTICE + code;
}

rmSync(out, { recursive: true, force: true });
const parts = await Promise.all([
  one("core.tsx", "v1/core.js", "es"),
  one("markdown.ts", "v1/markdown.js", "es"),
  one("old/core.ts", "sdk/v1/old.js", "es"),
  one("old/markdown.ts", "sdk/v1/old-markdown.js", "es"),
]);
const hash = createHash("sha256");
parts.forEach((part) => hash.update(part));
const version = hash.digest("hex").slice(0, 10);
await Promise.all([
  one("loader.ts", "v1.js", "iife", version),
  // The old widget's addresses. Everything it needs is in sdk/, as some sites host that folder themselves.
  // static/chatbot.css is the old widget's own, for browsers that kept its old bundle.
  one("old/embed.ts", "sdk/embed-chatbot.js", "iife", version),
  one("old/bundle.ts", "sdk/chatbot.bundle.js", "iife", version),
]);
// For pages that load the old script with the new config
for (const file of ["core.js", "markdown.js"]) cpSync(resolve(out, "v1", file), resolve(out, "sdk/v1", file));
cpSync(resolve(dir, "static"), resolve(out, "sdk"), { recursive: true });

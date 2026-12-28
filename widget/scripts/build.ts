import { createHash } from "node:crypto";
import { readFileSync, rmSync } from "node:fs";
import { resolve } from "node:path";
import { build } from "vite";

const dir = resolve(import.meta.dir, "..");
const out = resolve(dir, "dist");

/** Each file stands alone: none of them imports another */
async function one(entry: string, file: string, format: "es" | "iife", version = "") {
  await build({
    root: dir,
    configFile: false,
    logLevel: "warn",
    // Otherwise the old site's Tailwind setup is picked up
    css: { postcss: { plugins: [] } },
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
  return readFileSync(resolve(out, file));
}

rmSync(out, { recursive: true, force: true });
const parts = await Promise.all([
  one("core.tsx", "v1/core.js", "es"),
  one("markdown.ts", "v1/markdown.js", "es"),
]);
const hash = createHash("sha256");
parts.forEach((part) => hash.update(part));
await one("loader.ts", "v1.js", "iife", hash.digest("hex").slice(0, 10));

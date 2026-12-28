import { defineConfig } from "vite";

export default defineConfig({
  // Otherwise the old site's Tailwind setup is picked up
  css: { postcss: { plugins: [] } },
  build: { target: ["es2021", "safari15.4"] },
});

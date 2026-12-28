import { defineConfig } from "vite";

export default defineConfig({
  build: {
    target: ["es2021", "safari15.4"],
    rollupOptions: { input: ["index.html", "shop.html"] },
  },
});

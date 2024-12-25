import path from "path"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"

export default defineConfig({
  plugins: [react()],
  build: {
    outDir: 'dist-sdk',
    lib: {
      entry: path.resolve(__dirname, "src/index.js"),
      name: "ChatbotWidget",
      fileName: (format) => `chatbot.bundle.js`,
      formats: ["umd"]
    },
    sourcemap: false,
    minify: 'terser',
    terserOptions: {
      compress: {
        drop_console: true,
        drop_debugger: true
      }
    },
    rollupOptions: {
      external: ["react", "react-dom"],
      output: {
        globals: {
          react: "React",
          "react-dom": "ReactDOM"
        },
        assetFileNames: (assetInfo) => {
          if (assetInfo.name === 'style.css') return 'chatbot.css';
          return assetInfo.name;
        }
      }
    },
    cssCodeSplit: false,
    cssMinify: true,
    target: 'es2015',
    assetsInlineLimit: 4096
  },
  define: {
    'process.env': {}
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
})

import path from "path"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"

export default defineConfig({
  plugins: [react()],
  base: '/chatbot', // Set base path for this app
  build: {
    outDir: 'dist',
    sourcemap: false,
    minify: 'terser',
    terserOptions: {
      compress: {
        drop_console: true,
        drop_debugger: true
      }
    },
    rollupOptions: {
      input: path.resolve(__dirname, 'index.html'),
      output: {
        manualChunks: (id) => {
          if (id.includes('node_modules')) {
            const vendorName = id.split('node_modules/')[1].split('/')[0];
            if (['react', 'react-dom', 'react-router-dom'].includes(vendorName)) {
              return `vendor-${vendorName}`;
            }
            if (vendorName.startsWith('@radix-ui')) {
              return 'vendor-radix-ui';
            }
            if (vendorName === 'framer-motion') {
              return 'vendor-framer-motion';
            }
            return 'vendor-shared';
          }
        }
      }
    },
    chunkSizeWarningLimit: 3000,
    target: 'es2015',
    cssMinify: true,
    assetsInlineLimit: 4096,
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
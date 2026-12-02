import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { courseBundlePlugin } from './courseBundlePlugin';

export default defineConfig({
  plugins: [react(), courseBundlePlugin()],
  base: '/',
  server: {
    port: 5173,
    host: true,
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          const normalized = id.replace(/\\/g, '/');
          if (normalized.includes('/node_modules/katex/')) {
            return 'katex';
          }
          if (normalized.includes('/node_modules/fflate/')) {
            return 'zip';
          }
          if (
            normalized.includes('/node_modules/react/') ||
            normalized.includes('/node_modules/react-dom/') ||
            normalized.includes('/node_modules/react-router/') ||
            normalized.includes('/node_modules/react-router-dom/') ||
            normalized.includes('/node_modules/scheduler/')
          ) {
            return 'vendor';
          }
        },
      },
    },
  },
});

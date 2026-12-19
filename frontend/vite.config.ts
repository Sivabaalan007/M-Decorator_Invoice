import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { pwaServiceWorkerPlugin } from './pwa/vitePwaPlugin';

export default defineConfig({
  // Use relative base so the site works under GitHub Pages subpath (owner.github.io/repo/)
  base: './',
  plugins: [react(), pwaServiceWorkerPlugin()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/firebase') || id.includes('node_modules/@firebase')) {
            return 'vendor-firebase';
          }
          if (id.includes('node_modules/pdfjs-dist')) {
            return 'vendor-pdfjs';
          }
          if (id.includes('node_modules/@dnd-kit') || id.includes('node_modules/@radix-ui') || id.includes('node_modules/@tanstack')) {
            return 'vendor-ui';
          }
          if (id.includes('node_modules/react') || id.includes('node_modules/react-dom') || id.includes('node_modules/react-router')) {
            return 'vendor-react';
          }
        },
      },
    },
  },
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      '/api': {
        target: 'http://localhost:5000',
        changeOrigin: true,
        secure: false,
      },
    },
  },
});
